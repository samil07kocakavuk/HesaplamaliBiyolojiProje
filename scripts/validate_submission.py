"""Validate the course submission structure and placeholder readiness.

Run from the repository root:
    python scripts/validate_submission.py
    python scripts/validate_submission.py --strict
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

REQUIRED_FILES = [
    "SUBMISSION.json",
    "README.md",
    "AGENTS.md",
    "Dockerfile",
    "docker-compose.yml",
    ".env.example",
    ".gitignore",
    ".github/workflows/ci.yml",
    "docs/01_PRD.md",
    "docs/02_ARCHITECTURE.md",
    "docs/03_AI_WORKFLOW.md",
    "docs/04_TEST_REPORT.md",
]

REQUIRED_HEADINGS = {
    "docs/01_PRD.md": [
        "## Problem",
        "## Hedef Kitle",
        "## Kullanıcı Hikayeleri",
        "## MVP Kapsamı",
        "## Kapsam Dışı",
    ],
    "docs/02_ARCHITECTURE.md": [
        "## Sistem Mimarisi",
        "## Veritabanı Şeması (ERD)",
        "## API Özeti",
        "## Mimari Kararlar (ADR)",
    ],
    "docs/03_AI_WORKFLOW.md": [
        "## Kullanılan YZ Araçları",
        "## Başarılı Prompt Örnekleri",
        "## YZ Hataları ve İnsan Müdahalesi",
    ],
    "docs/04_TEST_REPORT.md": [
        "## Test Stratejisi",
        "## Çalıştırma Komutları",
        "## Test Sonuçları",
        "## Bilinen Kısıtlar",
    ],
}

PLACEHOLDERS = [
    "DEPLOY-SONRASI",
    "DEMO-SONRASI",
    "OGRENCI-NO",
    "Belirlenecek",
    "Proje Adı",
    "ekip-adi",
]


def main(strict: bool = False) -> int:
    errors: list[str] = []
    warnings: list[str] = []

    for relative in REQUIRED_FILES:
        if not (ROOT / relative).is_file():
            errors.append(f"Eksik dosya: {relative}")

    for directory in ("src", "tests"):
        if not (ROOT / directory).is_dir():
            errors.append(f"Eksik dizin: {directory}")

    for relative, headings in REQUIRED_HEADINGS.items():
        path = ROOT / relative
        if not path.is_file():
            continue
        text = path.read_text(encoding="utf-8")
        for heading in headings:
            if heading not in text:
                errors.append(f"{relative}: eksik başlık -> {heading}")

    submission_path = ROOT / "SUBMISSION.json"
    if submission_path.is_file():
        try:
            submission = json.loads(submission_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            errors.append(f"SUBMISSION.json geçersiz JSON: {exc}")
            submission = {}
        for key in (
            "project_name",
            "live_url",
            "health_endpoint",
            "repo_url",
            "ci_run_url",
            "demo_video_url",
            "demo_timestamps",
            "tech_stack",
            "ai_tools_used",
            "team_members",
        ):
            if key not in submission:
                errors.append(f"SUBMISSION.json eksik alan: {key}")
        if submission and any(
            placeholder in json.dumps(submission, ensure_ascii=False)
            for placeholder in PLACEHOLDERS
        ):
            warnings.append("SUBMISSION.json içinde doldurulmamış placeholder var.")

    env_tracked = subprocess.run(
        ["git", "ls-files", ".env"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    ).stdout.strip()
    if env_tracked:
        errors.append(".env Git tarafından takip ediliyor!")

    print(f"Kontrol edilen kök: {ROOT}")
    print(f"Hata: {len(errors)} | Uyarı: {len(warnings)}")
    for warning in warnings:
        print(f"UYARI: {warning}")
    for error in errors:
        print(f"HATA: {error}")

    if errors or (strict and warnings):
        return 1
    print("Yapı kontrolü geçti." + (" (strict)" if strict else ""))
    return 0


if __name__ == "__main__":
    raise SystemExit(main("--strict" in sys.argv[1:]))
