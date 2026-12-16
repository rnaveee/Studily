package com.rnave.studily.studyroom;

import com.rnave.studily.config.ConflictException;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomEntryDto;
import com.rnave.studily.studysession.StudySessionService;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

class StudyRoomCapacityTest extends StudyRoomIntegrationTest {

    private <T> List<Object> runTogether(List<User> actors, java.util.function.Function<User, Callable<T>> task)
            throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(actors.size());
        CountDownLatch ready = new CountDownLatch(actors.size());
        CountDownLatch go = new CountDownLatch(1);
        List<Future<Object>> futures = new ArrayList<>();
        for (User actor : actors) {
            futures.add(pool.submit(() -> {
                as(actor);
                try {
                    ready.countDown();
                    go.await();
                    return task.apply(actor).call();
                } catch (Exception e) {
                    return e;
                } finally {
                    SecurityContextHolder.clearContext();
                }
            }));
        }
        assertThat(ready.await(30, TimeUnit.SECONDS)).isTrue();
        go.countDown();
        List<Object> outcomes = new ArrayList<>();
        for (Future<Object> future : futures) {
            outcomes.add(future.get(60, TimeUnit.SECONDS));
        }
        pool.shutdown();
        return outcomes;
    }

    @RepeatedTest(3)
    void join_moreAtOnceThanThereAreSeats_endsWithExactlyTenInTheRoom() throws Exception {
        User host = newUser("host");
        RoomEntryDto entry = create(host, 1);
        String code = entry.room().code();
        List<User> joiners = newUsers("joiner", 18);

        List<Object> outcomes = runTogether(joiners, user -> () -> rooms.join(code, pomodoro(1)));

        assertThat(outcomes).filteredOn(o -> o instanceof RoomEntryDto).hasSize(9);
        assertThat(outcomes).filteredOn(o -> o instanceof ConflictException).hasSize(9)
                .extracting(o -> ((Exception) o).getMessage()).containsOnly("This room is full");
        Long roomId = roomRepository.findByCode(code).orElseThrow().getId();
        assertThat(sessionRepository.countByRoomIdAndStatusIn(roomId, StudySessionService.OPEN)).isEqualTo(10);
        assertThat(memberRepository.findCurrentUserIds(roomId)).hasSize(10);
        assertThat(view(host, code).members()).filteredOn(m -> m.inRoom()).hasSize(10);
    }

    @Test
    void join_theSamePersonTwiceAtOnce_getsOneSession() throws Exception {
        User host = newUser("host");
        User eager = newUser("eager");
        String code = create(host, 1).room().code();

        List<Object> outcomes = runTogether(List.of(eager, eager, eager),
                user -> () -> rooms.join(code, pomodoro(1)));

        assertThat(outcomes).filteredOn(o -> o instanceof RoomEntryDto).hasSize(1);
        assertThat(outcomes).filteredOn(o -> o instanceof ConflictException).hasSize(2);
        assertThat(sessionRepository.findByUserIdOrderByStartedAtDesc(eager.getId(),
                org.springframework.data.domain.PageRequest.of(0, 10)).getContent()).hasSize(1);
    }

    @Test
    void join_whileSeatsFreeUpAndFillAgain_neverExceedsTen() throws Exception {
        User host = newUser("host");
        String code = create(host, 1).room().code();
        List<User> first = newUsers("first", 9);
        first.forEach(u -> join(u, code, 1));
        List<User> late = newUsers("late", 6);
        leave(first.get(0), code);
        leave(first.get(1), code);

        List<Object> outcomes = runTogether(late, user -> () -> rooms.join(code, pomodoro(1)));

        assertThat(outcomes).filteredOn(o -> o instanceof RoomEntryDto).hasSize(2);
        Long roomId = roomRepository.findByCode(code).orElseThrow().getId();
        assertThat(sessionRepository.countByRoomIdAndStatusIn(roomId, StudySessionService.OPEN)).isEqualTo(10);
    }
}
