package com.project.restaurant.services;


import com.nimbusds.jose.JOSEException;
import com.project.restaurant.domain.dto.request.AuthenticationRequest;
import com.project.restaurant.domain.dto.request.GoogleLoginRequest;
import com.project.restaurant.domain.dto.request.IntrospectRequest;
import com.project.restaurant.domain.dto.request.LogoutRequest;
import com.project.restaurant.domain.dto.response.AuthenticationResponse;
import com.project.restaurant.domain.dto.response.IntrospectResponse;
import com.project.restaurant.repositories.UserRepository;

import java.text.ParseException;

public interface AuthenticationService {

    AuthenticationResponse authenticate(AuthenticationRequest authenticationRequest);

    IntrospectResponse introspect(IntrospectRequest request) throws JOSEException, ParseException;

    void logout(LogoutRequest request) throws ParseException, JOSEException;

    AuthenticationResponse loginWithGoogle(GoogleLoginRequest request);
}
