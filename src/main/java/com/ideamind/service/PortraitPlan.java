package com.ideamind.service;

import com.ideamind.dto.ChainItemDto;
import com.ideamind.dto.NodeDto;
import com.ideamind.dto.WorkspaceView;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

final class PortraitPlan {
    private static final Map<String, String> STATUS = Map.of(
            "confirmed", "已确认", "guess", "AI 猜测", "pending", "待确认", "conflict", "有冲突");
    private static final List<String> BANDS = List.of("基础", "能力", "决策", "实现", "验证与交付");

    private record Entry(String title, String detail, String status, String note) {}
    private record Section(String band, List<Entry> nodes) {}

    private PortraitPlan() {}

    static Map<String, Object> from(WorkspaceView snapshot, int version) {
        Map<String, NodeDto> nodes = snapshot.nodes().stream().filter(NodeDto::active)
                .collect(Collectors.toMap(NodeDto::id, Function.identity(), (a, b) -> a, LinkedHashMap::new));
        String overview = nodes.values().stream().filter(node -> "项目".equals(node.type()))
                .map(NodeDto::detail).filter(Objects::nonNull).findFirst().orElse("");
        List<Section> sections = new ArrayList<>();
        for (String band : BANDS) {
            var entries = snapshot.chain().stream().filter(item -> band.equals(item.band()))
                    .filter(item -> nodes.containsKey(item.nodeId()))
                    .map(item -> entry(nodes.get(item.nodeId()), item)).toList();
            if (!entries.isEmpty()) sections.add(new Section(band, entries));
        }
        var remaining = nodes.values().stream().filter(node -> !"confirmed".equals(node.status()))
                .map(node -> status(node) + " · " + node.title()).toList();
        var markdown = new StringBuilder("# ").append(snapshot.title()).append("\n\n");
        if (!overview.isBlank()) markdown.append(overview).append("\n\n");
        var path = new ArrayList<String>();
        var diagram = new StringBuilder("flowchart LR\n");
        for (Section section : sections) {
            markdown.append("## ").append(section.band()).append("\n\n");
            for (Entry node : section.nodes()) {
                markdown.append("- **").append(node.title()).append("**（").append(node.status())
                        .append("）：").append(node.detail()).append('\n');
                if (!node.note().isBlank()) markdown.append("  备注：").append(node.note()).append('\n');
                String id = "n" + path.size();
                path.add(id);
                diagram.append("  ").append(id).append("[\"")
                        .append((node.title() + " · " + node.status()).replaceAll("[\"<>\\r\\n]", " "))
                        .append("\"]\n");
            }
            markdown.append('\n');
        }
        markdown.append("## 未决清单\n\n");
        for (String item : remaining.isEmpty() ? List.of("暂无") : remaining) markdown.append("- ").append(item).append('\n');
        if (!path.isEmpty()) {
            if (path.size() > 1) diagram.append("  ").append(String.join(" --> ", path)).append('\n');
            String fence = String.valueOf((char) 96).repeat(3);
            markdown.append("\n## 总链路图\n\n").append(fence).append("mermaid\n")
                    .append(diagram).append(fence).append('\n');
        }
        return Map.of("title", snapshot.title(), "version", version, "overview", overview,
                "sections", sections, "remaining", remaining, "markdown", markdown.toString());
    }

    private static Entry entry(NodeDto node, ChainItemDto item) {
        return new Entry(node.title(), Objects.toString(node.detail(), "待补充"), status(node),
                Objects.toString(item.userNote(), ""));
    }

    private static String status(NodeDto node) {
        return node.status() == null ? "待确认" : STATUS.getOrDefault(node.status(), "待确认");
    }
}
