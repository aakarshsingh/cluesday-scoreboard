package com.cluesday.scoreboard.service;

import java.time.Duration;
import java.time.Instant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * Stops the app once it has been up for {@code RUN_FOR} (e.g. {@code 12h}), so Railway
 * only bills for quiz night. Unset means run forever. Live scores are only in memory, so
 * an active quiz always postpones the shutdown.
 */
@Service
public class AutoShutdownService {

	private static final Logger log = LoggerFactory.getLogger(AutoShutdownService.class);

	private final QuizService quizService;

	private final Duration runFor;

	private final Instant startedAt = Instant.now();

	public AutoShutdownService(QuizService quizService, @Value("${RUN_FOR:0}") Duration runFor) {
		this.quizService = quizService;
		this.runFor = runFor;
	}

	@Scheduled(initialDelay = 30_000, fixedDelay = 30_000)
	public void stopWhenDue() {
		if (!runFor.isPositive() || Instant.now().isBefore(startedAt.plus(runFor)) || quizService.hasActiveSession()) {
			return;
		}
		log.info("Up for {} with no active quiz, shutting down", runFor);
		// Exit 0 so Railway doesn't restart it. On its own thread, because shutdown waits
		// for running scheduled tasks.
		new Thread(() -> System.exit(0), "auto-shutdown").start();
	}

}
