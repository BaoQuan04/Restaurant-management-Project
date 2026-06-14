package com.project.restaurant.ai;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;

/** In-memory rate limiter: 20 request / phút / IP */
@Component
public class AiRateLimiter {

    private static final int  MAX_REQUESTS = 20;
    private static final long WINDOW_MS    = 60_000L;

    private final ConcurrentHashMap<String, Deque<Long>> ipRequests = new ConcurrentHashMap<>();

    public boolean isAllowed(String ip) {
        long now = System.currentTimeMillis();
        Deque<Long> times = ipRequests.computeIfAbsent(ip, k -> new ConcurrentLinkedDeque<>());

        synchronized (times) {
            while (!times.isEmpty() && times.peekFirst() < now - WINDOW_MS) {
                times.pollFirst();
            }
            if (times.size() >= MAX_REQUESTS) return false;
            times.addLast(now);
        }
        return true;
    }

    /** Dọn dẹp entry rỗng mỗi 2 phút để tránh memory leak */
    @Scheduled(fixedRate = 120_000)
    public void cleanUp() {
        long cutoff = System.currentTimeMillis() - WINDOW_MS;
        ipRequests.forEach((ip, deque) -> {
            synchronized (deque) {
                while (!deque.isEmpty() && deque.peekFirst() < cutoff) deque.pollFirst();
            }
        });
        ipRequests.entrySet().removeIf(e -> e.getValue().isEmpty());
    }
}
