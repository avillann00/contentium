package com.contentium.backend.service;

import java.util.List;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import com.contentium.backend.dto.UserCreateRequest;
import com.contentium.backend.dto.UserResponse;
import com.contentium.backend.exception.ResourceNotFoundException;
import com.contentium.backend.model.User;
import com.contentium.backend.repository.UserRepository;

@Service
public class UserService{
  private final UserRepository repo;
  private final PasswordEncoder encoder;

  public UserService(UserRepository repo, PasswordEncoder encoder){
    this.repo = repo;
    this.encoder = encoder;
  }

  public UserResponse createUser(UserCreateRequest request){
    User user = new User();
    user.setEmail(request.getEmail());
    user.setUsername(request.getUsername());
    user.setPassword(this.encoder.encode(request.getPassword()));
    user.setFirstName(request.getFirstName());
    user.setLastName(request.getLastName());

    User saved = repo.save(user);

    return toResponse(saved);
  }

  public List<UserResponse> getAllUsers(){
    return this.repo.findAll().stream().map(this::toResponse).toList();
  }

  public UserResponse getUserById(Long id){
    User user = repo.findById(id).orElseThrow(() -> new ResourceNotFoundException("User not found"));
    return toResponse(user);
  }

  public void deleteUser(Long id){
    this.repo.deleteById(id);
  }

  private UserResponse toResponse(User user){
    UserResponse dto = new UserResponse();
    dto.setId(user.getId());
    dto.setEmail(user.getEmail());
    dto.setUsername(user.getUsername());
    dto.setFirstName(user.getFirstName());
    dto.setLastName(user.getLastName());
    dto.setIsPro(user.getIsPro());
    dto.setIsActive(user.getIsActive());
    dto.setIsStaff(user.getIsStaff());
    return dto;
  }
}
