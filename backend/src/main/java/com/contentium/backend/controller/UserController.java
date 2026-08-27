package com.contentium.backend.controller;

import java.util.List;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.contentium.backend.dto.UserCreateRequest;
import com.contentium.backend.dto.UserResponse;
import com.contentium.backend.model.User;
import com.contentium.backend.service.UserService;

@RestController
@RequestMapping("/users")
public class UserController{
  private final UserService service;

  public UserController(UserService service){
    this.service = service;
  }

  @PostMapping
  public UserResponse createUser(@Valid @RequestBody UserCreateRequest request){
    return this.service.createUser(request);
  }

  @GetMapping
  public List<UserResponse> getAllUsers(){
    return this.service.getAllUsers();
  }

  @GetMapping("/{id}")
  public UserResponse getUser(@PathVariable Long id){
    return this.service.getUserById(id);
  }

  @DeleteMapping("/{id}")
  public void deleteUser(@PathVariable Long id){
    this.service.deleteUser(id);
  }
}
