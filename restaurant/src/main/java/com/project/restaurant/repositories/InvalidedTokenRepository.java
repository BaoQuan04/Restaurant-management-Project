package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.InvalidatedToken;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;
import org.springframework.web.bind.annotation.RestController;

@Repository
public interface InvalidedTokenRepository extends CrudRepository<InvalidatedToken, String> {
}
