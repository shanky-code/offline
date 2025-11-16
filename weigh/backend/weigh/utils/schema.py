from typing import Annotated
from decimal import Decimal
from pydantic import WithJsonSchema


# With Pydantic 2.11.7, Decimal are serialized as string | number out of
# the box (possibly because it is accounting for both serialization and
# validation).
DecimalStr = Annotated[
    Decimal,
    WithJsonSchema(
        json_schema={"type": "string"},
    ),
]
