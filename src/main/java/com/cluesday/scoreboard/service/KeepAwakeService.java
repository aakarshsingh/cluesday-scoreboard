package com.cluesday.scoreboard.service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse.BodyHandlers;
import java.time.Duration;
import java.time.ZoneId;
import java.time.ZonedDateTime;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Service;

/**
 * Railway puts the app to sleep after 5 to 10 minutes without outbound traffic, which
 * would lose a live quiz because scores are only in memory. Opening its own public
 * address, {@code APP_URL}, every minute prevents that while a quiz is active, and for
 * {@code AWAKE_FOR} from each {@code AWAKE_FROM} (a Spring cron expression in IST).
 * Database queries are not enough: Railway slept the app while it was making them.
 */
@Service
public class KeepAwakeService {

	private static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");

	private final QuizService quizService;

	private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

	private final String appUrl;

	private final CronExpression awakeFrom;

	private final Duration awakeFor;

	public KeepAwakeService(QuizService quizService, @Value("${APP_URL:}") String appUrl,
			@Value("${AWAKE_FROM:-}") String awakeFrom, @Value("${AWAKE_FOR:0}") Duration awakeFor) {
		this.quizService = quizService;
		this.appUrl = appUrl;
		this.awakeFrom = "-".equals(awakeFrom) ? null : CronExpression.parse(awakeFrom);
		this.awakeFor = awakeFor;
	}

	@Scheduled(fixedDelay = 60_000)
	public void keepAwake() throws IOException, InterruptedException {
		if (!appUrl.isEmpty() && (quizService.hasActiveSession() || isQuizNight(ZonedDateTime.now(ZONE)))) {
			http.send(HttpRequest.newBuilder(URI.create(appUrl)).timeout(Duration.ofSeconds(20)).build(),
					BodyHandlers.discarding());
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
