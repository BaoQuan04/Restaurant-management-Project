package com.project.restaurant.ai;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/ai")
public class AiController {

    private static final int MAX_MESSAGE_LENGTH = 500;

    @Autowired
    private AiService aiService;

    @Autowired
    private AiRateLimiter rateLimiter;

    @PostMapping("/chat")
    public ResponseEntity<Map<String, String>> chat(
            @RequestBody Map<String, String> body,
            HttpServletRequest request) {

        String clientIp = resolveClientIp(request);

        if (!rateLimiter.isAllowed(clientIp)) {
            return ResponseEntity.status(429)
                .body(Map.of("error", "Quá nhiều yêu cầu. Vui lòng thử lại sau 1 phút."));
        }

        String message = body.get("message");

        if (message == null || message.isBlank()) {
            return ResponseEntity.badRequest()
                .body(Map.of("error", "Nội dung tin nhắn không được để trống."));
        }

        if (message.length() > MAX_MESSAGE_LENGTH) {
            return ResponseEntity.badRequest()
                .body(Map.of("error", "Tin nhắn quá dài (tối đa 500 ký tự)."));
        }

        try {
            String reply = aiService.chat(message.trim());
            return ResponseEntity.ok(Map.of("reply", reply));
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                .body(Map.of("error", "Trợ lý AI tạm thời không khả dụng. Vui lòng thử lại sau."));
        }
    }

    private String resolveClientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
