.PHONY: install test lint ingest warehouse export-web web-dev web-build app clean

install:
	uv sync --extra dev
	cd web && npm install

test:
	uv run pytest

lint:
	uv run ruff check src tests app

ingest:
	uv run python -m where_to_next.ingestion.world_bank
	uv run python -m where_to_next.ingestion.imf

warehouse:
	uv run python -m where_to_next.warehouse.build

export-web:
	uv run python -m where_to_next.export.web_data

web-dev:
	cd web && npm run dev

web-build:
	cd web && npm run build

app:
	uv run streamlit run app/Home.py

clean:
	rm -rf .pytest_cache .ruff_cache htmlcov .coverage
