package com.contentium.backend.dto;

import lombok.Data;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Data
public class UserCreateRequest{
  @Email
  @NotBlank
  private String email;
  
  @NotBlank
  private String username;

  @NotBlank
  @size(min = 3)
  private String password;

  @NotBlank
  @size(min = 2)
  private String firstName;

  @NotBlank
  @size(min = 2)
  private String lastName;
}
