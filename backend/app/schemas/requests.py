from typing import Literal
from pydantic import BaseModel, Field


class GenerateRequest(BaseModel):
    question: str = Field(..., min_length=5, max_length=1000)
    domain: str = Field(default="AI/ML", max_length=100)
    experience: str = Field(..., min_length=5, max_length=4000)
    context: str = Field(default="", max_length=2000)
    style: Literal[
        "concise",
        "detailed",
        "professional",
        "beginner-friendly",
        "Concise answer",
        "Detailed answer",
        "Professional interview answer",
        "Beginner-friendly answer",
    ] = "professional"
    mode: Literal["fine-tuned", "base"] = "fine-tuned"


class GroqGenerateRequest(BaseModel):
    user_prompt: str = Field(default="", max_length=4000)
    question: str = Field(default="", max_length=1000)
    experience: str = Field(default="", max_length=4000)
    domain: str = Field(default="AI / Machine Learning", max_length=100)
    context: str = Field(default="", max_length=2000)
    style: str = Field(default="Professional interview answer", max_length=100)


class CompareRequest(BaseModel):
    question: str = Field(..., min_length=5, max_length=1000)
    domain: str = Field(default="Software Development", max_length=100)
    experience: str = Field(default="", max_length=4000)
