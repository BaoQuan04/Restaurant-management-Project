package com.project.restaurant.mapper;

import tools.jackson.databind.ObjectMapper;

public interface Mapper <A, B>{

    A mapFrom (B b);

    B mapTo(A a);

}
