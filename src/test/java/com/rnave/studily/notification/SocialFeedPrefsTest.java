package com.rnave.studily.notification;

import com.rnave.studily.config.CurrentUser;
import com.rnave.studily.notification.NotificationPrefsController.PrefsDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SocialFeedPrefsTest {

    private NotificationPrefsService service;
    private NotificationPrefsController controller;
    private NotificationPrefs stored;

    @BeforeEach
    void setUp() {
        service = mock(NotificationPrefsService.class);
        CurrentUser currentUser = mock(CurrentUser.class);
        when(currentUser.id()).thenReturn(5L);
        controller = new NotificationPrefsController(service, currentUser);
        stored = new NotificationPrefs();
        stored.setUserId(5L);
        when(service.prefsFor(5L)).thenReturn(stored);
        when(service.update(eq(5L), any())).thenAnswer(call -> call.getArgument(1));
    }

    private NotificationPrefs saved() {
        ArgumentCaptor<NotificationPrefs> captor = ArgumentCaptor.forClass(NotificationPrefs.class);
        verify(service).update(eq(5L), captor.capture());
        return captor.getValue();
    }

    @Test
    void theSettingIsOnByDefaultAndShownToTheClient() {
        assertThat(controller.get().socialFeed()).isTrue();
    }

    @Test
    void turningItOffLeavesEveryOtherSettingAsSent() {
        controller.update(new PrefsDto(true, false, true, false, true, false, false));

        NotificationPrefs updated = saved();
        assertThat(updated.isSocialFeed()).isFalse();
        assertThat(updated.isMessages()).isTrue();
        assertThat(updated.isClassReminders()).isFalse();
        assertThat(updated.isEventDayOf()).isTrue();
        assertThat(updated.isItemWeekAhead()).isFalse();
        assertThat(updated.isExamDayOf()).isTrue();
        assertThat(updated.isExamCountdown()).isFalse();
    }

    @Test
    void turningOffEverythingElseDoesNotTurnTheFeedOff() {
        controller.update(new PrefsDto(false, false, false, false, false, false, true));

        assertThat(saved().isSocialFeed()).isTrue();
    }

    @Test
    void anOldClientThatDoesNotSendTheSettingKeepsWhatWasSaved() {
        stored.setSocialFeed(false);

        controller.update(new PrefsDto(true, true, true, true, true, true, null));

        assertThat(saved().isSocialFeed()).isFalse();
    }

    @Test
    void anOldClientCannotTurnItBackOnByOmittingIt() {
        stored.setSocialFeed(true);

        controller.update(new PrefsDto(false, true, true, true, true, true, null));

        assertThat(saved().isSocialFeed()).isTrue();
        assertThat(saved().isMessages()).isFalse();
    }

    @Test
    void likesAndCommentsShowInTheNotificationCenter() {
        assertThat(NotificationController.CENTER_TYPES)
                .contains(NotificationType.POST_LIKE, NotificationType.POST_COMMENT);
    }
}
