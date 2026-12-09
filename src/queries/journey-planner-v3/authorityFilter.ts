const query = {
  query: `
################## Filter trips by authority (whiteListed)
#
# This query demonstrates how to filter trip results to only include
# journeys operated by specific authorities. The 'whiteListed' parameter
# restricts results to services from the specified authority IDs.
#
# In this example, only trips operated by NSB (now Vy) are returned
# for a journey from Oslo Bus Terminal to Drammen Bus Terminal.
#
# Use case: When you want to show only train options or only services
# from a particular transport provider.
#
{
  trip(
    from: {
      place: "NSR:StopPlace:6505"
      name: "Oslo Bussterminal, Oslo"
    },
    to: {
      place: "NSR:StopPlace:16804"
      name: "Drammen Bussterminal, Drammen"
    },
     filters: {
      select: {
        authorities: ["VYG:Authority:VYT"]
      }
    }
  ) {
    tripPatterns {
      expectedStartTime
      duration
      streetDistance
      legs {
        authority {
          name
        }
        fromPlace {
          name
        }
        toPlace {
          name
        }
        line {
          id
          publicCode
        }
        mode
      }
    }
  }
}
`,
  variables: {},
};

export default query;
