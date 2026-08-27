package com.contentium.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;

@Entity
@Table
@Data
public class User{
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)

  private Long id;

  @Column(unique = true)
  private String email;

  private String password;

  @Column(unique = true)
  private String username;

  private String firstName;
  private String lastName;
  private Boolean isActive;
  private Boolean isStaff;
  private Boolean isPro;
}
