.PHONY: install test lint ingest warehouse app clean

install:
	uv sync --extra dev

test:
	uv run pytest

lint:
	uv run ruff check src tests app

ingest:
	uv run python -m where_to_next.ingestion.world_bank

warehouse:
	uv run python -m where_to_next.warehouse.build

app:
	uv run streamlit run app/Home.py

clean:
	rm -rf .pytest_cache .ruff_cache htmlcov .coverage
