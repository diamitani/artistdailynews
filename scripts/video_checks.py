#!/usr/bin/env python3
"""Checks that can fail, for the daily video. No paid AI: rules plus a small local
speech-to-text model (faster-whisper), so they cost no credits.

  video_checks.py audio <audio-file> <expected-text-file>   one voice segment
  video_checks.py episode                                   the finished episode
Exit 0 = pass. Exit 1 = fail, with each problem printed as expected / saw.
"""
import difflib
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
MIN_MATCH = float(os.environ.get("ADN_MIN_MATCH", "0.75"))
NOT_STORY = re.compile(r"photo credit|image credit|photo by|photo:|courtesy of|click here|read more|\bsubscribe\b|\bsign up\b", re.I)
_model = None


def words(text):
    text = text.lower().replace("dot com", "com").replace("d m n", "dmn").replace("&", " and ")
    text = re.sub(r"(?<=\d),(?=\d)", "", text)
    return re.findall(r"[a-z0-9]+", text)


def transcribe(path, start=None, end=None):
    global _model
    if _model is None:
        from faster_whisper import WhisperModel
        _model = WhisperModel("base.en", device="cpu", compute_type="int8")
    src = str(path)
    tmp = None
    if start is not None:
        tmp = f"/tmp/adn-check-{os.getpid()}.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(start), "-to", str(end), "-i", src,
                        "-vn", "-ac", "1", "-ar", "16000", tmp], check=True)
        src = tmp
    segments, _ = _model.transcribe(src, language="en", beam_size=1)
    text = " ".join(s.text.strip() for s in segments)
    if tmp:
        os.remove(tmp)
    return text


def match(expected, heard):
    """Share of the script's letters and digits that are heard, in order. Letter by letter,
    so "Artist Daily News dot com" matches "artistdailynews.com"."""
    a, b = "".join(words(expected)), "".join(words(heard))
    if not a:
        return 0.0
    blocks = difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks()
    return sum(x.size for x in blocks if x.size >= 3) / len(a)


def audio_problem(expected, heard):
    """Fails on a low overall match, or when the ending is missing (cut-off audio)."""
    score = match(expected, heard)
    tail = "".join(words(expected))[-30:]
    heard_tail = "".join(words(heard))[-60:]
    if score < MIN_MATCH or match(tail, heard_tail) < 0.5:
        return f"audio does not match script (match {score:.0%})\n  expected: {expected}\n  saw: {heard}"
    return ""


def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height",
                          "-of", "json", str(path)], capture_output=True, text=True, check=True).stdout
    data = json.loads(out)
    video = next((s for s in data["streams"] if s["codec_type"] == "video"), {})
    audio = any(s["codec_type"] == "audio" for s in data["streams"])
    return float(data["format"]["duration"]), video.get("width"), video.get("height"), audio


def manifest_problems(manifest, today, previous_urls=()):
    problems = []
    if manifest.get("dateKey") != today:
        problems.append(f"wrong date: expected {today}, saw {manifest.get('dateKey')}")
    stories = [c for c in manifest.get("chapters", []) if str(c.get("id", "")).startswith("story-")]
    if not stories:
        problems.append("no stories in the episode")
    seen = set()
    for c in manifest.get("chapters", []):
        text = f"{c.get('headline', '')} {c.get('narration', '')}"
        if "\u2026" in text or "..." in text:
            problems.append(f"{c['id']}: cut-off text (ellipsis)")
        if NOT_STORY.search(text):
            problems.append(f"{c['id']}: photo credit or site boilerplate in the script")
        if not re.search(r"[.!?][\"'\u201d\u2019)]?\s*$", c.get("narration", "")):
            problems.append(f"{c['id']}: narration does not end on a full sentence")
    for c in stories:
        url = c.get("sourceUrl", "")
        if url in seen:
            problems.append(f"{c['id']}: same story used twice")
        seen.add(url)
        if url and url in previous_urls:
            problems.append(f"{c['id']}: story already ran in the previous episode")
        published = c.get("publishedAt")
        try:
            age = datetime.now(timezone.utc) - datetime.fromisoformat(published.replace("Z", "+00:00"))
            if age.total_seconds() > 60 * 3600:
                problems.append(f"{c['id']}: story is older than 60 hours ({published})")
        except (AttributeError, ValueError, TypeError):
            problems.append(f"{c['id']}: story has no readable publish date")
    return problems


def previous_urls():
    try:
        old = subprocess.run(["git", "show", "HEAD:src/data/daily-video.json"], cwd=ROOT,
                             capture_output=True, text=True, check=True).stdout
        data = json.loads(old)
        today = datetime.now(ZoneInfo("America/Chicago")).date().isoformat()
        if data.get("dateKey") == today:
            return set()  # a rebuild of today's episode may reuse today's stories
        return {c.get("sourceUrl") for c in data.get("chapters", []) if c.get("sourceUrl")}
    except (subprocess.CalledProcessError, ValueError):
        return set()


def episode_problems():
    manifest = json.loads((ROOT / "src/data/daily-video.json").read_text())
    today = datetime.now(ZoneInfo("America/Chicago")).date().isoformat()
    problems = manifest_problems(manifest, today, previous_urls())
    script = " ".join(c.get("narration", "") for c in manifest.get("chapters", []))
    for key, size in (("videoUrl", (1920, 1080)), ("verticalVideoUrl", (1080, 1920))):
        path = ROOT / "public" / manifest.get(key, "").lstrip("/")
        if not path.is_file() or path.stat().st_size < 200_000:
            problems.append(f"{key}: file missing or empty")
            continue
        duration, width, height, has_audio = probe(path)
        if (width, height) != size:
            problems.append(f"{key}: expected {size[0]}x{size[1]}, saw {width}x{height}")
        if not has_audio or not 20 <= duration <= 150:
            problems.append(f"{key}: bad audio or length ({duration:.0f}s)")
            continue
        problem = audio_problem(script, transcribe(path))
        if problem:
            problems.append(f"{key}: {problem}")
    return problems


def main():
    if sys.argv[1] == "audio":
        expected = Path(sys.argv[3]).read_text()
        problem = audio_problem(expected, transcribe(sys.argv[2]))
        problems = [problem] if problem else []
    else:
        problems = episode_problems()
    for p in problems:
        print(f"CHECK FAILED: {p}")
    if not problems:
        print("checks passed")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
