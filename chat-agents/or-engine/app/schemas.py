from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str = Field(default="ok", example="ok")
    service: str = Field(default="or-engine")
    solver: str = Field(default="PuLP CBC")
    version: str = Field(default="1.0.0")


# --- Transportation Optimization Schemas ---

class TransportationRequest(BaseModel):
    name: str = Field(default="Supply_Chain_Transportation", description="Name of the model")
    supplies: Dict[str, float] = Field(
        ...,
        description="Supply capacity for each supply node (source)",
        example={"Plant_A": 1000.0, "Plant_B": 1500.0}
    )
    demands: Dict[str, float] = Field(
        ...,
        description="Demand requirement for each demand node (destination)",
        example={"Store_1": 700.0, "Store_2": 800.0, "Store_3": 1000.0}
    )
    costs: Dict[str, Dict[str, float]] = Field(
        ...,
        description="Cost matrix: cost[source][destination]",
        example={
            "Plant_A": {"Store_1": 2.5, "Store_2": 4.0, "Store_3": 5.0},
            "Plant_B": {"Store_1": 3.0, "Store_2": 2.0, "Store_3": 4.5}
        }
    )
    allow_unbalanced: bool = Field(
        default=True,
        description="If True, handles cases where total supply exceeds total demand (or vice versa)"
    )


class AllocationItem(BaseModel):
    source: str
    destination: str
    quantity: float
    unit_cost: float
    total_cost: float


class TransportationResponse(BaseModel):
    status: str
    is_optimal: bool
    objective_value: Optional[float] = None
    total_supply: float
    total_demand: float
    is_balanced: bool
    allocations: List[AllocationItem] = []
    unfulfilled_demand: Dict[str, float] = {}
    unused_supply: Dict[str, float] = {}
    solver_message: Optional[str] = None
    execution_time_ms: float = 0.0


# --- Generic Linear Programming Schemas ---

class VariableDef(BaseModel):
    name: str
    lowBound: Optional[float] = 0.0
    upBound: Optional[float] = None
    cat: Literal["Continuous", "Integer", "Binary"] = "Continuous"


class ConstraintDef(BaseModel):
    name: str
    coefficients: Dict[str, float] = Field(..., description="Map of variable name to coefficient")
    sense: Literal["<=", ">=", "=="] = "<="
    rhs: float = Field(..., description="Right-hand side constant value")


class LinearProgramRequest(BaseModel):
    name: str = Field(default="Generic_Linear_Program")
    sense: Literal["minimize", "maximize"] = "minimize"
    variables: List[VariableDef] = Field(
        ...,
        description="Definitions of optimization decision variables",
        example=[
            {"name": "x1", "lowBound": 0, "cat": "Continuous"},
            {"name": "x2", "lowBound": 0, "cat": "Continuous"}
        ]
    )
    objective: Dict[str, float] = Field(
        ...,
        description="Objective function coefficients for each variable",
        example={"x1": 3.0, "x2": 5.0}
    )
    constraints: List[ConstraintDef] = Field(
        ...,
        description="Set of linear constraints",
        example=[
            {"name": "Labor_Constraint", "coefficients": {"x1": 2.0, "x2": 4.0}, "sense": "<=", "rhs": 100.0},
            {"name": "Material_Constraint", "coefficients": {"x1": 3.0, "x2": 1.0}, "sense": "<=", "rhs": 90.0}
        ]
    )


class LinearProgramResponse(BaseModel):
    name: str
    status: str
    is_optimal: bool
    objective_value: Optional[float] = None
    variable_values: Dict[str, float] = {}
    solver_message: Optional[str] = None
    execution_time_ms: float = 0.0
