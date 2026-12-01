"""URL routing for Task management and global task search."""

from django.urls import path

from apps.tasks.views import (
    GlobalTaskSearchView,
    ProjectTaskListCreateView,
    TaskDetailView,
)

urlpatterns = [
    path(
        "projects/<int:project_id>/tasks",
        ProjectTaskListCreateView.as_view(),
        name="project-task-list-create",
    ),
    path("tasks/<int:task_id>", TaskDetailView.as_view(), name="task-detail"),
    path("tasks", GlobalTaskSearchView.as_view(), name="task-global-search"),
]
