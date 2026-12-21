"""Resolve the approved Feishu template locally. Never log the return value."""
import os
import sys
import ctypes as c
from urllib.parse import urlsplit


def template_url():
    key = "MADSPACE_AD_STRATEGY_TEMPLATE_URL"
    url = os.environ.get(key, "").strip()
    if not url and sys.platform == "darwin":
        api = c.CDLL("/System/Library/Frameworks/Security.framework/Security")
        account, service = b"madspace", key.encode()
        length, data = c.c_uint32(), c.c_void_p()
        rc = api.SecKeychainFindGenericPassword(
            None, len(service), service, len(account), account,
            c.byref(length), c.byref(data), None)
        if rc == 0:
            try:
                url = c.string_at(data, length.value).decode()
            finally:
                api.SecKeychainItemFreeContent(None, data)
    parts = urlsplit(url)
    if parts.scheme != "https" or not parts.hostname or not parts.path.strip("/"):
        raise RuntimeError("Configure the approved template via Keychain or " + key)
    return url
