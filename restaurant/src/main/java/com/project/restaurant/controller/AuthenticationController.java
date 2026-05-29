package com.project.restaurant.controller;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSVerifier;
import com.nimbusds.jose.crypto.MACVerifier;
import com.project.restaurant.domain.dto.request.AuthenticationRequest;
import com.project.restaurant.domain.dto.request.GoogleLoginRequest;
import com.project.restaurant.domain.dto.request.IntrospectRequest;
import com.project.restaurant.domain.dto.request.LogoutRequest;
import com.project.restaurant.domain.dto.response.AuthenticationResponse;
import com.project.restaurant.domain.dto.response.IntrospectResponse;
import com.project.restaurant.services.AuthenticationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.parameters.P;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.text.ParseException;

@RestController
@RequestMapping(path = "/auth")
public class AuthenticationController {

    private AuthenticationService authenticationService;

    @Autowired
    public AuthenticationController(AuthenticationService authenticationService){
        this.authenticationService = authenticationService;
    }

    @PostMapping(path = "/token")
    ResponseEntity<AuthenticationResponse> authenticate(
            @RequestBody AuthenticationRequest request
            ){

        AuthenticationResponse authenticationResponse = authenticationService.authenticate(request);

        return new ResponseEntity<>(authenticationResponse, HttpStatus.OK);
    }

    @PostMapping(path = "/introspect")
    ResponseEntity<IntrospectResponse> introspect(
            @RequestBody IntrospectRequest request
            ) throws ParseException, JOSEException {
            IntrospectResponse introspectResponse = authenticationService.introspect(request);
            return new ResponseEntity<>(introspectResponse, HttpStatus.ACCEPTED);
    }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(
            @RequestBody LogoutRequest request
            ) throws ParseException, JOSEException {
        authenticationService.logout(request);
        return new ResponseEntity<>(HttpStatus.ACCEPTED);
    }

    // [Google Login] Nhận idToken từ FE, trả về JWT nội bộ — public endpoint, không cần JWT
    @PostMapping("/google")
    ResponseEntity<AuthenticationResponse> loginWithGoogle(
            @RequestBody GoogleLoginRequest request) {
        AuthenticationResponse response = authenticationService.loginWithGoogle(request);
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

}
