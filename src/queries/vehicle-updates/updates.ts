const query = {
  query: `
  ################### Example query - fetching all vehicles for codespaceId="SKY"
{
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
