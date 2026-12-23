package com.cluesday.scoreboard.service;

import com.cluesday.scoreboard.repository.QuizResultRepository;
import java.time.Duration;
import java.time.ZoneId;
import java.time.ZonedDateTime;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Service;

/**
 * Railway puts the app to sleep after 5 to 10 minutes without outbound traffic, which
 * would lose a live quiz because scores are only in memory. A small query every minute
 * prevents that while a quiz is active, and for {@code AWAKE_FOR} from each
 * {@code AWAKE_FROM} (a Spring cron expression in IST). Unset means only active quizzes.
 */
@Service
public class KeepAwakeService {

	private static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");

	private final QuizService quizService;

	private final QuizResultRepository quizResultRepository;

	private final CronExpression awakeFrom;

	private final Duration awakeFor;

	public KeepAwakeService(QuizService quizService, QuizResultRepository quizResultRepository,
			@Value("${AWAKE_FROM:-}") String awakeFrom, @Value("${AWAKE_FOR:0}") Duration awakeFor) {
		this.quizService = quizService;
		this.quizResultRepository = quizResultRepository;
		this.awakeFrom = "-".equals(awakeFrom) ? null : CronExpression.parse(awakeFrom);
		this.awakeFor = awakeFor;
	}

	@Scheduled(fixedDelay = 60_000)
	public void keepAwake() {
		if (quizService.hasActiveSession() || isQuizNight(ZonedDateTime.now(ZONE))) {
			quizResultRepository.count();
		}
	}

	boolean isQuizNight(ZonedDateTime now) {
		if (awakeFrom == null) {
			return false;
		}
		ZonedDateTime start = awakeFrom.next(now.minus(awakeFor));
		return start != null && !start.isAfter(now);
	}

}
