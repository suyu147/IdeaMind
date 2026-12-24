package com.ideamind.model;

import com.ideamind.entity.MessageEntity;
import com.ideamind.entity.NodeEntity;

import java.util.List;

public interface InterviewModel {
    default boolean isConfigured() {
        return false;
    }

    ModelProposal propose(String text, List<MessageEntity> messages, List<NodeEntity> nodes, ModelProposal.Pending pending);

    Question nextQuestion(List<MessageEntity> messages, List<NodeEntity> nodes, ModelProposal.Pending pending);
}
