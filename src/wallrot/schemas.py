from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, Field

Category = Literal["first_aid", "helpline", "legal_notice", "form_edition", "other"]


class Notice(BaseModel):
    frame: int = 0
    title: str
    text: str = Field(description="All legible words, verbatim")
    legible: bool
    box: list[float] = Field(description="x0,y0,x1,y1 as fractions of the frame")


class Notices(BaseModel):
    notices: list[Notice]


class Claim(BaseModel):
    text: str = Field(description="One checkable statement, as printed")
    category: Category
    population: Literal["adult", "child", "infant", "any"] = "any"
    search_query: str


class Claims(BaseModel):
    claims: list[Claim]


class Verdict(StrEnum):
    CURRENT = "current"
    OUTDATED = "outdated"
    UNVERIFIABLE = "unverifiable"


class Judgement(BaseModel):
    verdict: Verdict
    source_url: str = ""
    quote: str = Field("", description="Copied exactly from the source text")
    reason: str = ""


class Challenge(BaseModel):
    upheld: bool
    reason: str = ""


class Source(BaseModel):
    url: str
    title: str = ""
    text: str


class Finding(BaseModel):
    id: str
    notice: Notice
    claim: Claim
    judgement: Judgement
    approved: bool = False
