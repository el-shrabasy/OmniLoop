from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from app.schemas import (
    HealthResponse,
    TransportationRequest,
    TransportationResponse,
    LinearProgramRequest,
    LinearProgramResponse,
)
from app.solvers.transportation import solve_transportation
from app.solvers.generic_lp import solve_generic_lp

app = FastAPI(
    title="OR Optimization Microservice",
    description="High-performance Operations Research optimization service powered by Python, FastAPI, and PuLP.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Enable CORS for local dashboards, web apps, and AI layers
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["General"])
def read_root():
    return {
        "service": "OR Optimization Engine",
        "engine": "FastAPI + PuLP (CBC Solver)",
        "version": "1.0.0",
        "documentation": "/docs",
        "endpoints": {
            "health": "/health",
            "transportation_optimization": "/optimize/transportation",
            "linear_programming": "/optimize/lp"
        }
    }


@app.get("/health", response_model=HealthResponse, tags=["Monitoring"])
def get_health():
    """Verify that the OR microservice is online and healthy."""
    return HealthResponse(
        status="ok",
        service="or-engine",
        solver="PuLP CBC",
        version="1.0.0"
    )


@app.post(
    "/optimize/transportation",
    response_model=TransportationResponse,
    tags=["Optimization"],
    status_code=status.HTTP_200_OK,
    summary="Solve Supply Chain Transportation Problem"
)
def optimize_transportation(request: TransportationRequest):
    """
    Solves a classic or unbalanced transportation problem:
    - Minimizes total shipping/transit cost
    - Respects supply limits and satisfies demand constraints
    """
    try:
        result = solve_transportation(request)
        return result
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Solver execution error: {str(e)}")


@app.post(
    "/optimize/lp",
    response_model=LinearProgramResponse,
    tags=["Optimization"],
    status_code=status.HTTP_200_OK,
    summary="Solve Generic Linear/Integer Program"
)
def optimize_lp(request: LinearProgramRequest):
    """
    Solves a generalized Linear, Integer, or Mixed-Integer Programming (MIP) problem.
    Ideal for direct formulation or AI-generated optimization models.
    """
    try:
        result = solve_generic_lp(request)
        return result
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Solver execution error: {str(e)}")
