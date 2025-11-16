from ninja import Router, Schema, ModelSchema
from weigh.models.operations import RegisteredVehicle
from weigh.security import device_auth
from weigh.types import Request
from weigh.utils.schema import DecimalStr
from weigh.utils.rx import Checkpoint, pull_by_modified


router = Router(auth=device_auth)


class RegisteredVehicleOut(ModelSchema):
    id: int
    base_weight: DecimalStr

    class Meta:
        model = RegisteredVehicle
        fields = "__all__"


class PullRegisteredVehiclesOut(Schema):
    documents: list[RegisteredVehicleOut]
    checkpoint: Checkpoint | None


# TODO: Handle deletes.
# This is a POST request instead of GET so checkpoint objects can be passed easier.
@router.post(
    "/pull/",
    operation_id="pull-registered-vehicles",
    response=PullRegisteredVehiclesOut,
)
def pull_registered_vehicles(
    request: Request,
    batch_size: int,
    checkpoint: Checkpoint | None = None,
):
    return pull_by_modified(
        q=RegisteredVehicle.objects.all(),
        checkpoint=checkpoint,
        batch_size=batch_size,
    )
