from ninja import Router, Schema, ModelSchema
from weigh.models.operations import Option
from weigh.security import device_auth
from weigh.types import Request
from weigh.utils.rx import Checkpoint, pull_by_modified


router = Router(auth=device_auth)


class OptionOut(ModelSchema):
    id: int

    class Meta:
        model = Option
        fields = "__all__"


class PullOptionsOut(Schema):
    documents: list[OptionOut]
    checkpoint: Checkpoint | None


# TODO: Handle deletes.
# This is a POST request instead of GET so checkpoint objects can be passed easier.
@router.post(
    "/pull/",
    operation_id="pull-options",
    response=PullOptionsOut,
)
def pull_options(
    request: Request,
    batch_size: int,
    checkpoint: Checkpoint | None = None,
):
    return pull_by_modified(
        q=request.auth.facility.options.all(),
        checkpoint=checkpoint,
        batch_size=batch_size,
    )
