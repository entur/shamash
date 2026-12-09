const query = {
  query: `
  ################### Example query - fetching the 10 nearest vehicle sharing stations within 500 meters
  {
    stations(lat:59.913491, lon:10.757933, range: 500, count: 10) {
      lat
      lon
      name
      address
      capacity
      numBikesAvailable
      numDocksAvailable
      system { name { translation { language value } } }
    }
  }
  `,
};

export default query;
