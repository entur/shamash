const query = {
  query: `
  ################### Example query - fetching the 25 nearest scooters within 500 meters
  {
    vehicles(lat:59.911491, lon:10.757933, range: 500, count: 25, formFactors: SCOOTER) {
      lat
      lon
      pricingPlan { description { translation { language value } } }
      system { name { translation { language value } } }
    }
  }
  `,
};

export default query;
