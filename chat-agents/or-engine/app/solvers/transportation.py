import time
from typing import Dict
import pulp
from app.schemas import TransportationRequest, TransportationResponse, AllocationItem


def solve_transportation(req: TransportationRequest) -> TransportationResponse:
    start_time = time.perf_counter()

    sources = list(req.supplies.keys())
    destinations = list(req.demands.keys())

    total_supply = sum(req.supplies.values())
    total_demand = sum(req.demands.values())
    is_balanced = abs(total_supply - total_demand) < 1e-5

    # Initialize PuLP optimization problem
    prob = pulp.LpProblem(req.name, pulp.LpMinimize)

    # Decision variables: flow from source i to destination j
    routes = [(i, j) for i in sources for j in destinations]
    flow_vars = pulp.LpVariable.dicts("Flow", (sources, destinations), lowBound=0, cat=pulp.LpContinuous)

    # Validate cost matrix coverage and build objective
    objective_terms = []
    for i in sources:
        if i not in req.costs:
            raise ValueError(f"Source '{i}' is missing from the cost matrix.")
        for j in destinations:
            if j not in req.costs[i]:
                raise ValueError(f"Cost from '{i}' to '{j}' is missing in the cost matrix.")
            cost = req.costs[i][j]
            objective_terms.append(cost * flow_vars[i][j])

    prob += pulp.lpSum(objective_terms), "Total_Transportation_Cost"

    # Add Supply and Demand Constraints
    if is_balanced or not req.allow_unbalanced:
        # Balanced or strict equality mode
        for i in sources:
            prob += pulp.lpSum([flow_vars[i][j] for j in destinations]) == req.supplies[i], f"Supply_Constraint_{i}"
        for j in destinations:
            prob += pulp.lpSum([flow_vars[i][j] for i in sources]) == req.demands[j], f"Demand_Constraint_{j}"
    else:
        # Unbalanced mode:
        if total_supply > total_demand:
            # All demand must be satisfied, supply can have slack
            for i in sources:
                prob += pulp.lpSum([flow_vars[i][j] for j in destinations]) <= req.supplies[i], f"Supply_Constraint_{i}"
            for j in destinations:
                prob += pulp.lpSum([flow_vars[i][j] for i in sources]) >= req.demands[j], f"Demand_Constraint_{j}"
        else:
            # Demand exceeds supply: all available supply must be exhausted
            for i in sources:
                prob += pulp.lpSum([flow_vars[i][j] for j in destinations]) == req.supplies[i], f"Supply_Constraint_{i}"
            for j in destinations:
                prob += pulp.lpSum([flow_vars[i][j] for i in sources]) <= req.demands[j], f"Demand_Constraint_{j}"

    # Solve with default CBC solver (quiet mode)
    solver = pulp.PULP_CBC_CMD(msg=False)
    prob.solve(solver)

    status_str = pulp.LpStatus[prob.status]
    is_optimal = (prob.status == pulp.constants.LpStatusOptimal)

    allocations = []
    unused_supply: Dict[str, float] = {}
    unfulfilled_demand: Dict[str, float] = {}

    if is_optimal:
        # Collect positive flows
        for i in sources:
            source_sent = 0.0
            for j in destinations:
                qty = flow_vars[i][j].varValue or 0.0
                if qty > 1e-6:
                    unit_cost = req.costs[i][j]
                    allocations.append(AllocationItem(
                        source=i,
                        destination=j,
                        quantity=round(qty, 4),
                        unit_cost=unit_cost,
                        total_cost=round(qty * unit_cost, 4)
                    ))
                    source_sent += qty
            unused_qty = req.supplies[i] - source_sent
            if unused_qty > 1e-5:
                unused_supply[i] = round(unused_qty, 4)

        for j in destinations:
            dest_received = sum((flow_vars[i][j].varValue or 0.0) for i in sources)
            unfulfilled = req.demands[j] - dest_received
            if unfulfilled > 1e-5:
                unfulfilled_demand[j] = round(unfulfilled, 4)

        obj_value = round(pulp.value(prob.objective), 4) if prob.objective is not None else 0.0
        msg = "Optimal transportation plan found successfully."
    else:
        obj_value = None
        msg = f"Solver finished with non-optimal status: {status_str}."

    elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)

    return TransportationResponse(
        status=status_str,
        is_optimal=is_optimal,
        objective_value=obj_value,
        total_supply=total_supply,
        total_demand=total_demand,
        is_balanced=is_balanced,
        allocations=allocations,
        unused_supply=unused_supply,
        unfulfilled_demand=unfulfilled_demand,
        solver_message=msg,
        execution_time_ms=elapsed_ms
    )
