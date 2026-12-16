package com.rnave.studily.user;

import com.rnave.studily.config.CurrentUser;
import com.rnave.studily.user.PrivacyPrefsController.PrivacyDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.AdditionalAnswers.returnsFirstArg;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class PrivacyPrefsControllerTest {

    private UserRepository userRepository;
    private CurrentUser currentUser;
    private PrivacyPrefsController controller;
    private User me;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        currentUser = mock(CurrentUser.class);
        controller = new PrivacyPrefsController(userRepository, currentUser);
        me = new User();
        me.setId(1L);
        when(currentUser.entity()).thenReturn(me);
        when(userRepository.save(any(User.class))).then(returnsFirstArg());
    }

    @Test
    void get_defaultsEverySharingSettingToOn() {
        PrivacyDto dto = controller.get();

        assertThat(dto.shareOnlineStatus()).isTrue();
        assertThat(dto.shareSessionStatus()).isTrue();
        assertThat(dto.shareSessionView()).isTrue();
    }

    @Test
    void update_missingSharingFieldsKeepTheStoredValues() {
        me.setShareOnlineStatus(false);
        me.setShareSessionStatus(true);
        me.setShareSessionView(false);

        PrivacyDto result = controller.update(new PrivacyDto(false, ScheduleVisibility.FRIENDS, null, null, null));

        assertThat(me.isShareOnlineStatus()).isFalse();
        assertThat(me.isShareSessionStatus()).isTrue();
        assertThat(me.isShareSessionView()).isFalse();
        assertThat(result.shareOnlineStatus()).isFalse();
        assertThat(result.shareSessionStatus()).isTrue();
        assertThat(result.shareSessionView()).isFalse();
        assertThat(result.readReceipts()).isFalse();
        assertThat(result.scheduleVisibility()).isEqualTo(ScheduleVisibility.FRIENDS);
    }

    @Test
    void update_explicitValuesAreSaved() {
        PrivacyDto result = controller.update(new PrivacyDto(true, ScheduleVisibility.FRIENDS, false, false, false));

        assertThat(me.isShareOnlineStatus()).isFalse();
        assertThat(me.isShareSessionStatus()).isFalse();
        assertThat(me.isShareSessionView()).isFalse();
        assertThat(result.shareOnlineStatus()).isFalse();
        assertThat(result.shareSessionStatus()).isFalse();
        assertThat(result.shareSessionView()).isFalse();
    }

    @Test
    void update_explicitTrueTurnsASettingBackOn() {
        me.setShareOnlineStatus(false);
        me.setShareSessionStatus(false);
        me.setShareSessionView(false);

        controller.update(new PrivacyDto(true, ScheduleVisibility.FRIENDS, true, null, true));

        assertThat(me.isShareOnlineStatus()).isTrue();
        assertThat(me.isShareSessionStatus()).isFalse();
        assertThat(me.isShareSessionView()).isTrue();
    }

    @Test
    void update_changesOnlyTheFieldsGiven() {
        controller.update(new PrivacyDto(true, ScheduleVisibility.FRIENDS, null, false, null));

        assertThat(me.isShareOnlineStatus()).isTrue();
        assertThat(me.isShareSessionStatus()).isFalse();
        assertThat(me.isShareSessionView()).isTrue();
    }
}
