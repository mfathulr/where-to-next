"""Custom exception hierarchy for where-to-next."""


class WhereToNextError(Exception):
    """Base error for all application-level failures."""


class ConfigError(WhereToNextError):
    """Raised when configuration files are missing or fail validation."""


class IngestionError(WhereToNextError):
    """Raised when fetching or storing external API data fails."""


class DataValidationError(WhereToNextError):
    """Raised when raw or transformed datasets violate quality checks."""


class WarehouseError(WhereToNextError):
    """Raised when DuckDB build or query execution fails."""


class ScoringError(WhereToNextError):
    """Raised when scoring weights or normalization inputs are invalid."""
