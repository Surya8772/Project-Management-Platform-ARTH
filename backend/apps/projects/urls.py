"""URL routing for Project and ProjectMember endpoints."""

from django.urls import path

from apps.projects.views import (
    ProjectDetailView,
    ProjectListCreateView,
    ProjectMemberDeleteView,
    ProjectMemberListCreateView,
)

urlpatterns = [
    path("projects", ProjectListCreateView.as_view(), name="project-list-create"),
    path("projects/<int:project_id>", ProjectDetailView.as_view(), name="project-detail"),
    path(
        "projects/<int:project_id>/members",
        ProjectMemberListCreateView.as_view(),
        name="project-member-list-create",
    ),
    path(
        "projects/<int:project_id>/members/<int:user_id>",
        ProjectMemberDeleteView.as_view(),
        name="project-member-delete",
    ),
]
