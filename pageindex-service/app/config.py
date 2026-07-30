from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "qwen2.5:7b-instruct"
    pageindex_store_path: str = "./pageindex_store"


@lru_cache
def get_settings() -> Settings:
    return Settings()


def litellm_model_name(settings: Settings) -> str:
    """LiteLLM expects Ollama models addressed as 'ollama/<model>'."""
    return f"ollama/{settings.ollama_model}"
