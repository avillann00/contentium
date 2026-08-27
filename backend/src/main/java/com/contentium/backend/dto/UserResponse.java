package com.contentium.backend.dto;

import lombok.Data;

@Data
public class UserResponse{
  private Long id;
  private String email;
  private String username;
  private String firstName;
  private String lastName;
  private Boolean isActive;
  private Boolean isStaff;
  private Boolean isPro;
}
