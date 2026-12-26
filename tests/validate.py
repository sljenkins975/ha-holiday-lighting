"""Offline release checks. Run from repository root."""
from pathlib import Path
import json
import os
import re

import sys
sys.dont_write_bytecode = True
root = Path("custom_components")
paths = [p for p in root.iterdir() if p.is_dir()]
assert len(paths) == 1
component = paths[0]
manifest = json.loads((component / "manifest.json").read_text())
assert manifest["domain"] == component.name == "holiday_lighting"
assert json.loads(Path("hacs.json").read_text())["name"] == manifest["name"]
assert all(manifest[k] for k in ("documentation", "issue_tracker", "codeowners", "version"))
assert json.loads((component/"translations/en.json").read_text()) == json.loads((component/"strings.json").read_text())
assert (component/"brand/icon.png").read_bytes().startswith(b"\x89PNG")
version = manifest["version"]
assert re.fullmatch(r"[0-9]+[.][0-9]+[.][0-9]+",version)
panel = (component/"panel.js").read_text()
assert f'const PANEL_VERSION = "v{version}";' in panel
assert '${PANEL_VERSION}' in panel.split("<footer>")[1].split("</footer>")[0]
assert manifest["categories"] == ["lighting.lighting_systems"]
assert "?v=" + version in (component/"__init__.py").read_text()
assert "## " + version in Path("CHANGELOG.md").read_text()
if os.getenv("GITHUB_REF_TYPE") == "tag":
    assert os.environ["GITHUB_REF_NAME"] == "v" + version
for p in component.rglob("*"):
    if not p.is_file() or p.suffix not in {".py",".js",".json"}:
        continue
    text = p.read_text()
    if p.suffix == ".py":
        compile(text,str(p),"exec")
    assert not re.search(r"(?<![0-9])(?:[0-9]{1,3}[.]){3}[0-9]{1,3}(?![0-9])|-----BEGIN .*PRIVATE KEY|gh[pousr]_[a-zA-Z0-9]{30,}", text), p
print("Passed release checks for", version)

# Test the pure calendar logic without a running Home Assistant instance.
import importlib
from types import ModuleType
from datetime import datetime, timezone

pkg = ModuleType("schedule_test")
pkg.__path__ = [str(component.resolve())]
sys.modules[pkg.__name__] = pkg
devices = ModuleType("schedule_test.devices")
devices.valid_pattern = lambda value, choices: False
sys.modules[devices.__name__] = devices
schedule = importlib.import_module("schedule_test.schedule")
cfg = schedule.defaults()
assert not cfg["enabled"]
cfg["enabled"] = True
cfg["indoor"].update(mode="fixed", start="18:00", end="22:00")
cfg["outdoor"].update(mode="fixed", start="19:00", end="00:30")
events = schedule.parse_events([{"summary":"Winter", "start":"2030-12-24", "end":"2030-12-25"}])
midnight = datetime(2030, 12, 25, 0, 0, tzinfo=timezone.utc)
assert not schedule.plan(midnight,cfg,"indoor",events,None)["active"]
assert schedule.plan(midnight,cfg,"outdoor",events,None)["theme"] == "Winter"
assert schedule.plan(midnight,cfg,"outdoor",events,None)["active"]
assert not schedule.plan(midnight.replace(minute=30),cfg,"outdoor",events,None)["active"]
assert not schedule.plan(midnight,cfg,"outdoor",events,None,valid=False)["active"]
print("Schedule checks passed")
