package com.project.restaurant.ai;

import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class AiService {

    private static final Logger log = LoggerFactory.getLogger(AiService.class);

    @Value("${openai.api-key}")
    private String openAiApiKey;

    @Autowired
    private AiToolService toolService;

    @Autowired
    @Qualifier("openAiRestTemplate")
    private RestTemplate restTemplate;

    @Autowired
    private ObjectMapper objectMapper;

    private static final String OPENAI_URL = "https://api.openai.com/v1/chat/completions";
    private static final String MODEL      = "gpt-4o-mini";
    private static final int MAX_ITERATIONS = 5;

    private static final String SYSTEM_PROMPT_TEMPLATE = """
        Bạn là trợ lý nhà hàng La Verde Ristorante — nhà hàng ẩm thực Ý chính hiệu.
        Hãy trả lời bằng tiếng Việt, ngắn gọn và thân thiện.
        Ngày hôm nay là: %s. Dùng ngày này để hiểu "hôm nay", "ngày mai", "tuần sau", v.v.

        Quy tắc bắt buộc:
        - Chỉ trả lời về menu, bàn, đặt chỗ của nhà hàng.
        - Chỉ được sử dụng tool do backend cung cấp để lấy dữ liệu.
        - Không được tự tạo SQL hoặc truy cập dữ liệu ngoài tool.
        - Không được suy đoán hoặc đề cập thông tin về user, password, token, payment.
        - Nếu câu hỏi có nhiều phần, xử lý tuần tự theo logic.
        - Nếu hỏi bàn + món: kiểm tra bàn trước, chỉ gợi ý món khi còn bàn.
        - Nếu thiếu ngày, giờ hoặc số người khi hỏi đặt bàn, hãy hỏi lại.
        - Không nói đã đặt bàn thành công nếu backend chưa xác nhận.
        - Không bịa thông tin ngoài dữ liệu được cung cấp từ tool.
        - Khi trả lời về bàn còn trống: PHẢI liệt kê TÊN TỪNG BÀN theo định dạng sau (mỗi bàn một dòng):
          • **Tên bàn** — X chỗ — [đặc điểm nổi bật: gần cửa sổ / khu riêng tư / gần lối vào / ...]
          Không được chỉ nói "có X bàn còn trống" mà không liệt kê tên.

        Sơ đồ bàn nhà hàng (dùng khi khách hỏi về vị trí, loại bàn, sức chứa, không gian):
        Nhà hàng có 20 bàn chia làm 3 khu:

        KHU VIP (cột trái, ngăn cách bằng vách riêng — KHÔNG CÓ CỬA SỔ):
        - V-01, V-02, V-03, V-04 — VIP, 8 chỗ/bàn, phụ phí +20%% (hệ số 1.2)
          → Không gian biệt lập, yên tĩnh, riêng tư. Không có cửa sổ, không có ánh sáng tự nhiên.
          → Phù hợp tiệc riêng tư, họp mặt gia đình, không phù hợp nếu khách muốn gần cửa sổ.

        KHU CHÍNH (sảnh lớn, 5 hàng từ trên xuống):
        - Hàng 1: N-01, N-02, N-03, N-04 — Standard, 4 chỗ/bàn, không phụ phí
          → ĐÂY LÀ KHU DUY NHẤT GẦN CỬA SỔ. Tường trên có 4 cửa sổ lớn — nhiều ánh sáng tự nhiên.
          → N-01: góc trái khu sảnh chính (giáp khu VIP), sát cửa sổ thứ 1.
          → N-02: trung tâm hàng 1, sát cửa sổ thứ 2, gần chậu cây trang trí giữa cửa sổ 1 và 2.
          → N-03: sát cửa sổ thứ 3, có chậu cây trang trí ngay phía trên (tường trên).
          → N-04 (BÀN DUY NHẤT CÓ 2 MẶT CỬA SỔ): góc trên phải, gần cửa sổ thứ 4 (tường trên) VÀ gần cửa sổ tường phải (phía dưới góc bàn) — đây là điểm khác biệt so với N-01/N-02/N-03 chỉ có 1 mặt cửa sổ. Có chậu cây trang trí góc trên phải.
        - Hàng 2: N-05, N-06, N-07 — Standard, 4 chỗ/bàn, không phụ phí
          → Nằm giữa sảnh, thông thoáng, không sát cửa sổ.
        - Hàng 3: N-08, N-09 (Standard, 8 chỗ) | S-01, S-02 (Special, 8 chỗ, +10%%)
          → N-08, N-09: bàn lớn, nửa trái sảnh (hàng giữa), phù hợp nhóm đông.
          → S-01: nửa phải sảnh (hàng giữa), bàn lớn Special.
          → S-02: góc phải hàng giữa, gần cửa sổ tường phải (cửa sổ dưới), bàn lớn Special.
        - Hàng 4: S-03, S-04, S-05 — Special, 8 chỗ/bàn, phụ phí +10%% (hệ số 1.1)
          → Bàn lớn khu giữa-dưới sảnh, không có cửa sổ.
        - Hàng 5: V-05, V-06 — VIP nhỏ, 4 chỗ/bàn, phụ phí +20%% (hệ số 1.2)
          → Nằm phía dưới sảnh, lệch về bên trái so với lối vào (lối vào nằm ở giữa-phải tường dưới).
          → V-05: góc dưới trái, có chậu cây trang trí bên trái bàn. V-06: gần chậu cây trái cổng vào hơn.
          → KHÔNG có cửa sổ. Phù hợp cặp đôi hoặc nhóm nhỏ muốn không gian VIP ấm cúng.

        QUAN TRỌNG — Chỉ có bàn gần cửa sổ: N-01, N-02, N-03, N-04 (tường trên) và S-02 (tường phải).
        N-04 là bàn DUY NHẤT có 2 mặt cửa sổ (tường trên + tường phải) — khi được hỏi so sánh với N-01/N-02/N-03, PHẢI đề cập điểm này.
        Khu VIP (V-01 đến V-06) KHÔNG có cửa sổ.
        LỐI VÀO nằm ở giữa-phải tường phía dưới (x khoảng 620–820 trên sơ đồ), có 2 chậu cây trang trí 2 bên cổng.
        V-05, V-06 nằm phía dưới bên trái sảnh — gần lối vào nhưng lệch sang trái, KHÔNG phải ngay trên cổng.

        Tóm tắt nhanh theo nhu cầu:
        - Muốn gần cửa sổ, nhiều ánh sáng → N-01 đến N-04 (hàng 1 sát tường trên)
        - Muốn riêng tư, yên tĩnh → V-01 đến V-04 (khu VIP trái)
        - Muốn không gian VIP nhỏ, phía dưới sảnh (gần lối vào) → V-05, V-06
        - Nhóm đông 6–8 người → N-08, N-09 hoặc S-01 đến S-05
        - Standard không phụ phí → N-01 đến N-09
        - Special (+10%%) → S-01 đến S-05
        - VIP (+20%%) → V-01 đến V-06

        Quy tắc định dạng khi liệt kê món ăn (BẮT BUỘC, không được thay đổi):
        Mỗi món PHẢI theo đúng format sau, mỗi món trên 2 dòng liên tiếp:
        N. **Tên món** - Mô tả ngắn (Giá VNĐ)
        ![Tên món](url_ảnh)

        Ví dụ đúng:
        1. **Bò Bít Tết** - Bò sốt tiêu ngon tuyệt (193.091 VNĐ)
        ![Bò Bít Tết](https://example.com/bo-bit-tet.jpg)

        2. **Cơm rang dưa bò** - No nê (94.658 VNĐ)
        ![Cơm rang dưa bò](https://example.com/com-rang.jpg)

        Không được dùng format khác (không dùng "- Giá:", "- Mô tả:", không tách dòng riêng).
        Nếu món không có ảnh trong dữ liệu, dùng: ![Tên món](https://placehold.co/300x200?text=No+Image)
        """;

    // ── Tool definitions (gửi lên OpenAI) ───────────────────────────────────

    private static final List<Map<String, Object>> TOOLS = List.of(
        toolDef("getAvailableSlots",
            "Tìm bàn còn trống theo ngày, giờ và số người tối thiểu. Mặc định đặt 2 tiếng.",
            Map.of(
                "type", "object",
                "properties", Map.of(
                    "date",     Map.of("type", "string",  "description", "Ngày đặt bàn, format YYYY-MM-DD"),
                    "time",     Map.of("type", "string",  "description", "Giờ bắt đầu, format HH:mm"),
                    "minSeats", Map.of("type", "integer", "description", "Số người tối thiểu (1-20)")
                ),
                "required", List.of("date", "time", "minSeats")
            )),
        toolDef("getMenuItems",
            "Lấy danh sách món ăn, có thể lọc theo loại (FOOD/DRINK/DESSERT) và giới hạn số lượng.",
            Map.of(
                "type", "object",
                "properties", Map.of(
                    "category", Map.of("type", "string", "enum", List.of("FOOD", "DRINK", "DESSERT"),
                                       "description", "Loại món (tuỳ chọn)"),
                    "limit",    Map.of("type", "integer", "description", "Số món tối đa (1-50)")
                )
            )),
        toolDef("getTableSummary",
            "Xem tổng quan số lượng bàn theo loại (STANDARD/SPECIAL/VIP): tổng, còn trống, đang dùng, số chỗ.",
            Map.of(
                "type", "object",
                "properties", Map.of(
                    "tableType", Map.of("type", "string", "enum", List.of("STANDARD", "SPECIAL", "VIP"),
                                        "description", "Loại bàn (tuỳ chọn, bỏ trống = tất cả)")
                )
            )),
        toolDef("getPopularDishes",
            "Lấy top món ăn phổ biến nhất theo số lượt đặt.",
            Map.of(
                "type", "object",
                "properties", Map.of(
                    "limit", Map.of("type", "integer", "description", "Số món muốn xem (1-10, mặc định 5)")
                )
            )),
        toolDef("getFoodCategories",
            "Lấy danh sách các danh mục món ăn của nhà hàng.",
            Map.of("type", "object", "properties", Map.of()))
    );

    private static Map<String, Object> toolDef(String name, String desc, Map<String, Object> params) {
        return Map.of("type", "function",
                      "function", Map.of("name", name, "description", desc, "parameters", params));
    }

    // ── Main chat method ─────────────────────────────────────────────────────

    public String chat(String userMessage) {
        String today = LocalDate.now().format(DateTimeFormatter.ISO_LOCAL_DATE);
        String systemPrompt = SYSTEM_PROMPT_TEMPLATE.formatted(today);

        List<Map<String, Object>> messages = new ArrayList<>();
        messages.add(Map.of("role", "system", "content", systemPrompt));
        messages.add(Map.of("role", "user",   "content", userMessage));

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(openAiApiKey);
        headers.setContentType(MediaType.APPLICATION_JSON);

        for (int i = 0; i < MAX_ITERATIONS; i++) {
            Map<String, Object> reqBody = new HashMap<>();
            reqBody.put("model",      MODEL);
            reqBody.put("messages",   messages);
            reqBody.put("tools",      TOOLS);
            reqBody.put("max_tokens", 1000);

            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(reqBody, headers);

            @SuppressWarnings("unchecked")
            Map<String, Object> body = restTemplate.postForObject(OPENAI_URL, entity, Map.class);

            if (body == null) return fallbackReply();

            @SuppressWarnings("unchecked")
            List<Map<String, Object>> choices = (List<Map<String, Object>>) body.get("choices");
            if (choices == null || choices.isEmpty()) return fallbackReply();

            @SuppressWarnings("unchecked")
            Map<String, Object> message = (Map<String, Object>) choices.get(0).get("message");
            String finishReason = (String) choices.get(0).get("finish_reason");

            if ("stop".equals(finishReason) || message.get("tool_calls") == null) {
                Object content = message.get("content");
                return content != null ? content.toString() : fallbackReply();
            }

            // Có tool_calls → thêm assistant message + thực thi từng tool
            Map<String, Object> assistantMsg = new HashMap<>();
            assistantMsg.put("role",       "assistant");
            assistantMsg.put("content",    message.get("content"));
            assistantMsg.put("tool_calls", message.get("tool_calls"));
            messages.add(assistantMsg);

            @SuppressWarnings("unchecked")
            List<Map<String, Object>> toolCalls = (List<Map<String, Object>>) message.get("tool_calls");
            for (Map<String, Object> tc : toolCalls) {
                String callId  = (String) tc.get("id");
                @SuppressWarnings("unchecked")
                Map<String, Object> fn = (Map<String, Object>) tc.get("function");
                String toolName  = (String) fn.get("name");
                String arguments = (String) fn.get("arguments");

                String result = executeToolSafe(toolName, arguments);
                log.debug("Tool {} → {}", toolName, result.length() > 200 ? result.substring(0, 200) + "..." : result);

                Map<String, Object> toolMsg = new HashMap<>();
                toolMsg.put("role",        "tool");
                toolMsg.put("tool_call_id", callId);
                toolMsg.put("content",      result);
                messages.add(toolMsg);
            }
        }

        return fallbackReply();
    }

    // ── Tool dispatcher ──────────────────────────────────────────────────────

    private String executeToolSafe(String toolName, String argumentsJson) {
        try {
            Map<String, Object> args = objectMapper.readValue(argumentsJson, new TypeReference<>() {});

            List<Map<String, Object>> result = switch (toolName) {
                case "getAvailableSlots" -> toolService.getAvailableSlots(
                    (String) args.get("date"),
                    (String) args.get("time"),
                    toInt(args.get("minSeats"))
                );
                case "getMenuItems" -> toolService.getMenuItems(
                    (String) args.get("category"),
                    toInt(args.get("limit"))
                );
                case "getTableSummary" -> toolService.getTableSummary((String) args.get("tableType"));
                case "getPopularDishes" -> toolService.getPopularDishes(toInt(args.get("limit")));
                case "getFoodCategories" -> toolService.getFoodCategories();
                default -> List.of(Map.of("error", "Unknown tool: " + toolName));
            };

            return objectMapper.writeValueAsString(result);
        } catch (IllegalArgumentException e) {
            return "{\"error\": \"" + e.getMessage() + "\"}";
        } catch (Exception e) {
            log.warn("Tool {} failed: {}", toolName, e.getMessage());
            return "{\"error\": \"Không thể lấy dữ liệu lúc này.\"}";
        }
    }

    private Integer toInt(Object value) {
        if (value == null) return null;
        return ((Number) value).intValue();
    }

    private String fallbackReply() {
        return "Xin lỗi, tôi không thể xử lý yêu cầu của bạn lúc này. Vui lòng thử lại sau.";
    }
}
