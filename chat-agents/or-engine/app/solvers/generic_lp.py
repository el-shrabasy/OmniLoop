import time
from typing import Dict
import pulp
from app.schemas import LinearProgramRequest, LinearProgramResponse


def solve_generic_lp(req: LinearProgramRequest) -> LinearProgramResponse:
    start_time = time.perf_counter()

    # Determine sense
    sense = pulp.LpMaximize if req.sense.lower() == "maximize" else pulp.LpMinimize
    prob = pulp.LpProblem(req.name, sense)

    # Category mapping
    cat_map = {
        "Continuous": pulp.LpContinuous,
        "Integer": pulp.LpInteger,
        "Binary": pulp.LpBinary
    }

    # Create variables
    pulp_vars: Dict[str, pulp.LpVariable] = {}
    for v in req.variables:
        pulp_cat = cat_map.get(v.cat, pulp.LpContinuous)
        # If binary, bounds are automatically [0, 1]
        low = 0 if v.cat == "Binary" else v.lowBound
        up = 1 if v.cat == "Binary" else v.upBound
        pulp_vars[v.name] = pulp.LpVariable(v.name, lowBound=low, upBound=up, cat=pulp_cat)

    # Objective function
    obj_terms = []
    for var_name, coeff in req.objective.items():
        if var_name not in pulp_vars:
            raise ValueError(f"Variable '{var_name}' in objective is not declared in variables list.")
        obj_terms.append(coeff * pulp_vars[var_name])
    prob += pulp.lpSum(obj_terms), "Objective_Function"

    # Constraints
    for c in req.constraints:
        c_terms = []
        for var_name, coeff in c.coefficients.items():
            if var_name not in pulp_vars:
                raise ValueError(f"Variable '{var_name}' in constraint '{c.name}' is not declared.")
            c_terms.append(coeff * pulp_vars[var_name])

        expression = pulp.lpSum(c_terms)
        if c.sense == "<=":
            prob += (expression <= c.rhs), c.name
        elif c.sense == ">=":
            prob += (expression >= c.rhs), c.name
        elif c.sense == "==":
            prob += (expression == c.rhs), c.name
        else:
            raise ValueError(f"Unsupported constraint sense '{c.sense}' in constraint '{c.name}'.")

    # Solve
    solver = pulp.PULP_CBC_CMD(msg=False)
    prob.solve(solver)

    status_str = pulp.LpStatus[prob.status]
    is_optimal = (prob.status == pulp.constants.LpStatusOptimal)

    var_values: Dict[str, float] = {}
    if is_optimal:
        for name, var in pulp_vars.items():
            var_values[name] = round(var.varValue or 0.0, 4)
        obj_value = round(pulp.value(prob.objective), 4) if prob.objective is not None else 0.0
        msg = f"Optimal solution found for '{req.name}'."
    else:
        obj_value = None
        msg = f"Problem finished with status: {status_str}."

    elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)

    return LinearProgramResponse(
        name=req.name,
        status=status_str,
        is_optimal=is_optimal,
        objective_value=obj_value,
        variable_values=var_values,
        solver_message=msg,
        execution_time_ms=elapsed_ms
    )
