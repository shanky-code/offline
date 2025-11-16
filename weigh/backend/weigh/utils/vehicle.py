def normalize_vehicle_number(no: str) -> str:
    """
    Normalizes a vehicle number. This method should always match the
    one on the frontend.
    """

    no = no.strip().upper()

    no = no.replace("#", "")
    no = no.replace("-", "")
    no = no.replace("_", "")
    no = no.replace("/", "")
    no = no.replace(" ", "")

    return no.strip()
