from django.urls import path

from .views import (
    ClassroomAnnouncementCreateView,
    ClassroomAnnouncementDetailView,
    ClassroomAnnouncementsView,
    ClassroomApplyDiffView,
    ClassroomCourseUpdateView,
    ClassroomImportView,
    ClassroomPeopleInviteView,
    ClassroomPeopleRemoveView,
    ClassroomPeopleView,
    ClassroomPreviewView,
    ClassroomPushGradesView,
    ClassroomSubmissionGradeView,
    ClassroomSubmissionReturnView,
    ClassroomSubmissionsView,
    ClassroomSyncView,
    ClassroomWorkCreateView,
    ClassroomWorkItemDetailView,
    ClassroomWorkView,
    DriveAttachFileView,
)

app_name = "integrations"

urlpatterns = [
    path("classroom/preview/", ClassroomPreviewView.as_view(), name="classroom-preview"),
    path("classroom/import/", ClassroomImportView.as_view(), name="classroom-import"),
    path("classroom/sync/", ClassroomSyncView.as_view(), name="classroom-sync"),
    path("classroom/apply-diff/", ClassroomApplyDiffView.as_view(), name="classroom-apply-diff"),
    path(
        "classroom/courses/<str:curso_id>/",
        ClassroomCourseUpdateView.as_view(),
        name="classroom-course-update",
    ),
    path(
        "classroom/courses/<str:curso_id>/announcements/",
        ClassroomAnnouncementsView.as_view(),
        name="classroom-announcements",
    ),
    path(
        "classroom/courses/<str:curso_id>/announcements/create/",
        ClassroomAnnouncementCreateView.as_view(),
        name="classroom-announcement-create",
    ),
    path(
        "classroom/courses/<str:curso_id>/announcements/<str:ann_id>/",
        ClassroomAnnouncementDetailView.as_view(),
        name="classroom-announcement-detail",
    ),
    path(
        "classroom/courses/<str:curso_id>/people/",
        ClassroomPeopleView.as_view(),
        name="classroom-people",
    ),
    path(
        "classroom/courses/<str:curso_id>/people/invite/",
        ClassroomPeopleInviteView.as_view(),
        name="classroom-people-invite",
    ),
    path(
        "classroom/courses/<str:curso_id>/people/<str:kind>/<str:target_id>/",
        ClassroomPeopleRemoveView.as_view(),
        name="classroom-people-remove",
    ),
    path(
        "classroom/courses/<str:curso_id>/submissions/<str:course_work_id>/",
        ClassroomSubmissionsView.as_view(),
        name="classroom-submissions",
    ),
    path(
        "classroom/courses/<str:curso_id>/submissions/<str:course_work_id>/<str:submission_id>/",
        ClassroomSubmissionGradeView.as_view(),
        name="classroom-submission-grade",
    ),
    path(
        "classroom/courses/<str:curso_id>/submissions/<str:course_work_id>/<str:submission_id>/return/",
        ClassroomSubmissionReturnView.as_view(),
        name="classroom-submission-return",
    ),
    path(
        "classroom/courses/<str:curso_id>/work/",
        ClassroomWorkView.as_view(),
        name="classroom-work",
    ),
    path(
        "classroom/courses/<str:curso_id>/work/create/",
        ClassroomWorkCreateView.as_view(),
        name="classroom-work-create",
    ),
    path(
        "classroom/courses/<str:curso_id>/work/<str:item_type>/<str:item_id>/",
        ClassroomWorkItemDetailView.as_view(),
        name="classroom-work-item",
    ),
    path("classroom/push-grades/", ClassroomPushGradesView.as_view(), name="classroom-push-grades"),
    path("drive/attach/", DriveAttachFileView.as_view(), name="drive-attach"),
]
