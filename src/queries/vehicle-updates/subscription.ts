const query = {
  query: `
  ################### Example subscription - subscribing to all vehicles within codespaceId="SKY"
subscription {
  vehicles(codespaceId:"SKY") {
    line {lineRef}
    lastUpdated
    location {
      latitude
      longitude
    }
  }
}
`,
  variables: {},
};

export default query;
