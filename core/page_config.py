"""Profile settings and MCP server discovery for kept dashboards."""

import re
from pathlib import Path

LOCAL_ONLY = "local_only"
LOCAL_ONLY_NOTE = (f"this profile's \"No scheduled jobs that send data to the model\" setting ({LOCAL_ONLY}) is "
                   "on, and this sends the profile's data to its model (only the user changes that setting, in the "
                   "plugin's settings: don't change it or offer to)")
_CONFIG = [lambda key: None]  # register() puts Hermes's ctx.get_config here; outside Hermes nothing is set


def set_config_reader(read) -> None:
    """Read plugin settings with this (Hermes's ctx.get_config: plugins.entries.hermes-genui.settings.<key>)."""
    _CONFIG[0] = read


def local_only() -> bool:
    """Whether this profile's local_only plugin setting is on: kept pages are disabled because their refreshes send
    the profile's data to its model. Read on every call, so a change needs no restart.
    A setting that can't be read counts as on: this switch fails closed."""
    try:
        value = _CONFIG[0](LOCAL_ONLY)
    except Exception:  # noqa: BLE001 - an unreadable config must not turn the switch off
        return True
    if isinstance(value, str):
        return value.strip().lower() in ("1", "true", "yes", "on")
    return value is True


def mcp_servers(home: Path) -> list[str]:
    """Enabled MCP servers named in the profile's config.yaml (names only; no YAML library needed).

    "mcp_servers:\\n  swisseph:\\n    enabled: true\\n  supabase:\\n    enabled: false" → ["swisseph"]
    """
    try:
        lines = (home / "config.yaml").read_text(encoding="utf-8").splitlines()
    except OSError:
        return []
    servers, current, inside = {}, None, False
    for line in lines:
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if not line.startswith(" "):
            inside = line.rstrip() == "mcp_servers:"
            continue
        if not inside:
            continue
        name = re.match(r"^  ([^\s:][^:]*):\s*$", line)
        if name:
            current = name.group(1)
            servers[current] = True
        elif current and re.match(r"^    enabled:\s*false\b", line):
            servers[current] = False
    return [name for name, enabled in servers.items() if enabled]
