import React, { useState, useEffect } from "react";
import LandingPage from "./Home-page/Landing-page";
// import About from "./Home-page/About";
import Blog from "./Home-page/Blog";
import Infographic from "./Home-page/Infographic";

function HomePage() {
  

  return (
    <>
      <LandingPage />
      {/* <About /> */}
      <Infographic />
      <Blog />
    </>
  );
}

export default HomePage;


    
