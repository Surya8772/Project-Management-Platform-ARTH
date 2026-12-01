"""Centralized Policy-Based Access Control (PBAC) policy engine."""

from dataclasses import dataclass
from enum import Enum
from typing import Any, Callable

from apps.authorization.authorization_errors import (
    AuthorizationDeniedError,
    TaskCompletionPolicyError,
    UnknownPolicyActionError,
)
from apps.authorization.project_policies import (
    can_delete_project,
    can_manage_project_members,
    can_update_project,
    can_view_project,
)
from apps.authorization.task_policies import (
    can_complete_task,
    can_create_task,
    can_delete_task,
    can_update_task,
)


class PolicyAction(str, Enum):
    """Canonical PBAC actions enforced across the platform."""

    PROJECT_VIEW = "project:view"
    PROJECT_UPDATE = "project:update"
    PROJECT_DELETE = "project:delete"
    PROJECT_MANAGE_MEMBERS = "project:manage_members"
    TASK_CREATE = "task:create"
    TASK_UPDATE = "task:update"
    TASK_DELETE = "task:delete"
    TASK_COMPLETE = "task:complete"

    def __str__(self) -> str:
        return self.value


PolicyEvaluator = Callable[[Any, Any], tuple[bool, str]]


@dataclass(frozen=True)
class PolicyDecision:
    """Structured result of evaluating a PBAC policy."""

    allowed: bool
    reason: str = ""
    action: str = ""


_POLICY_REGISTRY: dict[str, PolicyEvaluator] = {
    PolicyAction.PROJECT_VIEW: can_view_project,
    PolicyAction.PROJECT_UPDATE: can_update_project,
    PolicyAction.PROJECT_DELETE: can_delete_project,
    PolicyAction.PROJECT_MANAGE_MEMBERS: can_manage_project_members,
    PolicyAction.TASK_CREATE: can_create_task,
    PolicyAction.TASK_UPDATE: can_update_task,
    PolicyAction.TASK_DELETE: can_delete_task,
    PolicyAction.TASK_COMPLETE: can_complete_task,
}

_VALIDATION_DENY_ACTIONS = {PolicyAction.TASK_COMPLETE}


def evaluate_policy(user: Any, action: PolicyAction | str, resource: Any) -> PolicyDecision:
    """Evaluate a PBAC policy and return a structured PolicyDecision without raising."""
    action_key = str(action)
    policy_fn = _POLICY_REGISTRY.get(action_key)
    if policy_fn is None:
        raise UnknownPolicyActionError(f"Unregistered PBAC action: {action_key}")

    if user is None or not getattr(user, "is_authenticated", False):
        return PolicyDecision(
            allowed=False,
            reason="Authentication is required.",
            action=action_key,
        )

    allowed, reason = policy_fn(user, resource)
    return PolicyDecision(allowed=allowed, reason=reason, action=action_key)


def authorize(
    user: Any,
    action: PolicyAction | str,
    resource: Any,
    *,
    enforce: bool = True,
) -> bool:
    """
    Central PBAC entry point: authorize(user, action, resource).

    - When enforce=True (default): returns True on allow, or raises
      TaskCompletionPolicyError (422) for task:complete violations /
      AuthorizationDeniedError (403) for all other denials.
    - When enforce=False: returns True (allow) or False (deny).
    """
    decision = evaluate_policy(user, action, resource)
    if decision.allowed:
        return True

    if not enforce:
        return False

    if decision.action in _VALIDATION_DENY_ACTIONS:
        raise TaskCompletionPolicyError(detail=decision.reason)

    raise AuthorizationDeniedError(detail=decision.reason)
