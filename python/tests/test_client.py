"""Exercise the installed distribution without transmitting any data."""
import http.client
import importlib.metadata as metadata
import json
import os
import unittest
from unittest.mock import patch

import dougabako
from dougabako import DougabakoError, inspect, retime


class ClientTest(unittest.TestCase):
    def setUp(self):
        self.key = "dgb_" + "1" * 64
        env = patch.dict(os.environ, {"DOUGABAKO_KEY": self.key})
        env.start()
        self.addCleanup(env.stop)
        http_patch = patch.object(http.client, "HTTPSConnection")
        self.connection = http_patch.start()
        self.addCleanup(http_patch.stop)
        self.client = self.connection.return_value
        self.response = self.client.getresponse.return_value
        self.response.status = 200
        self.response.getheader.return_value = "29"
        self.issues = {"ok": False, "summary": {"issueCount": 1}, "issues": [
            {"code": "chapter_short", "line": 3}], "truncated": False}
        self.response.read.return_value = json.dumps(self.issues).encode()

    def assert_code(self, code, fn, *args, **kwargs):
        with self.assertRaises(DougabakoError) as caught:
            fn(*args, **kwargs)
        self.assertEqual(caught.exception.code, code)
        self.assertNotIn(self.key, str(caught.exception))
        return caught.exception

    def test_metadata(self):
        dist = metadata.distribution("dougabako-inspect")
        self.assertEqual(dist.metadata["Requires-Python"], ">=3.10")
        self.assertFalse(dist.requires)
        self.assertTrue(os.path.samefile(dist.locate_file("dougabako.py"), dougabako.__file__))

    def test_chapter(self):
        data = {"media": {"durationSec": 60},
                "description": "00:00 開始\n00:24 Demo\n00:51 Recap"}
        result = inspect(data, language="ja")
        self.assertFalse(result["ok"])
        self.assertEqual(result["issues"][0]["line"], 3)
        self.assertEqual(result["remaining"], 29)
        self.connection.assert_called_once_with("dougabako.com", timeout=15)
        self.client.request.assert_called_once()
        args, kw = self.client.request.call_args
        self.assertEqual(args, ("POST", "/api/v1/inspect"))
        self.assertEqual(json.loads(kw["body"]), data)
        self.assertNotIn(self.key.encode(), kw["body"])
        self.assertEqual(kw["headers"]["Accept-Language"], "ja")
        self.assertEqual(kw["headers"]["X-Dougabako-Key"], self.key)
        self.client.close.assert_called_once()

    def test_shift(self):
        for fmt, offset in [("srt", 250), ("vtt", -250)]:
            self.response.read.return_value = json.dumps({"ok": True, "subtitles": "result",
                "summary": {"format": fmt, "cues": 1, "offsetMs": offset}}).encode()
            data = {"subtitles": "input", "offsetMs": offset}
            self.assertEqual(retime(data)["summary"]["offsetMs"], offset)
            args, kw = self.client.request.call_args
            self.assertEqual(args, ("POST", "/api/v1/retime"))
            self.assertEqual(json.loads(kw["body"]), data)
            self.assertEqual(kw["headers"]["Accept-Language"], "en")

    def test_invalid_key(self):
        del os.environ["DOUGABAKO_KEY"]
        self.assert_code("invalid_key", inspect, {"media": {}})
        self.connection.assert_not_called()

    def test_input(self):
        for obj in ({}, [], {"x": float("nan")}, {"x": object()}):
            self.assert_code("invalid_input", inspect, obj)
        self.assert_code("invalid_language", inspect, {"a": 1}, language="unknown")
        self.connection.assert_not_called()

    def test_size(self):
        inspect({"x": "a" * (128 * 1024 - 8)})
        self.assert_code("payload_too_large", inspect, {"x": "あ" * 44000})
        self.connection.assert_called_once()

    def test_no_follow_no_retry(self):
        for status in [302, 401, 422, 429, 503]:
            self.response.status = status
            self.response.getheader.return_value = "0"
            e = self.assert_code("http_error", inspect, {"a": 1})
            self.assertEqual((e.status, e.remaining), (status, 0))
        self.assertEqual(self.connection.call_count, 5)
        self.assertEqual(self.client.close.call_count, 5)
        self.response.read.assert_not_called()

    def test_timeout(self):
        self.client.getresponse.side_effect = TimeoutError()
        self.assert_code("timeout", inspect, {"a": 1})
        self.client.close.assert_called_once()
        self.connection.assert_called_once()

    def test_network_error(self):
        self.client.request.side_effect = OSError()
        self.assert_code("network_error", inspect, {"a": 1})
        self.client.close.assert_called_once()

    def test_invalid_reply(self):
        for msg in (b"{", b"[]", b"{}", b'{"summary": 1}', b'{"summary": {}}'):
            self.response.read.return_value = msg
            self.assert_code("invalid_response", inspect, {"a": 1})
        self.response.read.return_value = json.dumps(self.issues).encode()
        self.assert_code("invalid_response", retime, {"subtitles": "a", "offsetMs": 1})

    def test_unknown_balance(self):
        self.response.getheader.return_value = "invalid"
        self.assertIsNone(inspect({"a": 1})["remaining"])


if __name__ == "__main__":
    unittest.main()
