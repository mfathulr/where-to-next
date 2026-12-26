.PHONY: install test lint ingest warehouse export-web web-dev web-build reports clean

install:
	uv sync --extra dev
	cd web && npm install

test:
	uv run pytest

lint:
	uv run ruff check src tests

ingest:
	uv run python -m where_to_next.ingestion.world_bank
	uv run python -m where_to_next.ingestion.imf

warehouse:
	uv run python -m where_to_next.warehouse.build

export-web:
	uv run python -m where_to_next.export.web_data

reports:
	uv run python -m where_to_next.reporting.executive_report
	uv run python -m where_to_next.reporting.country_profiles
	uv run python -m where_to_next.reporting.presentation

web-dev:
	cd web && npm run dev

web-build:
	cd web && npm run build

clean:
	rm -rf .pytest_cache .ruff_cache htmlcov .coverage
