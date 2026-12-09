const query = {
  query: `
################## Filter by transport submode (local bus only)
#
# This query demonstrates how to filter trips to use only specific
# transport submodes. In this case, only local buses are allowed,
# excluding express buses, regional buses, etc.
#
# The 'transportSubModes' parameter accepts an array of submodes.
# For buses, common submodes include:
# - localBus: Regular city/local buses
# - expressBus: Long-distance express services
# - regionalBus: Regional bus services
# - shuttleBus: Shuttle services
#
# Use case: When you want to find trips using only local city buses,
# perhaps for a more scenic route or to use a specific ticket type.
#
{
  trip(
    from: {
      place: "NSR:StopPlace:59872"
    },
    to: {
      place: "NSR:StopPlace:58211"
    },
    modes: {
      accessMode: foot
      egressMode: foot
      transportModes: [{
        transportMode: bus
        transportSubModes: [localBus]
      }]
    }
  ) {
    tripPatterns {
      duration
      streetDistance
      legs {
        expectedStartTime
        expectedEndTime
        transportSubmode
        mode
        distance
        line {
          id
          publicCode
        }
      }
    }
  }
}
`,
  variables: {},
};

export default query;
