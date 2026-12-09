const query = {
  query: `
  ################### Example query - fetching all estimated timetables for codespaceID="GOA", lineID="GOA:Line:59", datedServiceJourneyID="GOA:DatedServiceJourney:3128_STV-SAS_24-08-23"
{
  estimatedVehicleJourneys(
    codespaceID: "GOA"
    lineID: "GOA:Line:59"
    
    # Extra journey IDs are currently just named dated service journey ID
    datedServiceJourneyID: "GOA:DatedServiceJourney:3128_STV-SAS_24-08-23"
    
    # Either a service journey ID with a service date or a dated service journey ID is required
    # serviceJourneyID: "VYB:ServiceJourney:3926c62058eb143fe5ac97578b6fdaeca3ae5c95_3205752"
    # serviceDate: "2024-08-21"
  ) {
    codespaceID
    lineID
    datedServiceJourneyID
    serviceDate
    serviceJourneyID
    recordedAtTime
    isCancelled
  }
}
`,
  variables: {},
};

export default query;
