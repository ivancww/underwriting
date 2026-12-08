#!/usr/bin/env python3
"""Opt-in live connectivity and negative authorization checks; no health data.

Usage: python3 scripts/check_gas_health.py https://script.google.com/macros/s/.../exec
Health is self-reported by the deployment; it does not prove rule correctness,
authorized access, deployment identity, or end-to-end assessment behavior.
"""
import json
import sys
import urllib.parse
import urllib.request


def request(url, body=None):
    data = None if body is None else json.dumps(body).encode('utf-8')
    req = urllib.request.Request(url, data=data, headers={} if data is None else {'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=30) as response:
        if response.status != 200:
            raise RuntimeError('Unexpected HTTP status')
        return json.load(response)


def main(url):
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme != 'https' or parsed.hostname != 'script.google.com' or not parsed.path.startswith('/macros/s/') or not parsed.path.endswith('/exec') or parsed.query or parsed.fragment:
        raise ValueError('Expected a Google Apps Script deployment URL')
    expected = {'success': True, 'appId': 'underwriting', 'gas': 'CONNECTED', 'googleSheet': 'CONNECTED', 'schema': 'READY', 'adminRequired': False}
    for name, result in [('GET', request(url + '?action=health')), ('POST', request(url, {'action': 'health'}))]:
        if any(result.get(k) != v for k, v in expected.items()):
            raise RuntimeError(name + ' health response did not match expected status')
        print(name + ' health: expected status reported')
    for action in ('adminStatus', 'adminDirectory'):
        result = request(url, {'action': action, 'adminSessionProof': 'invalid-test-proof'})
        if result.get('success') is not False:
            raise RuntimeError(action + ' did not reject an invalid proof')
        print(action + ': invalid proof rejected')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Provide one deployment URL')
    main(sys.argv[1])
