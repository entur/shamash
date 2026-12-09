const query = {
  query: `
################## Direct scooter rental trip (scooter_rental as directMode)
#
# This query plans a trip using only rental e-scooters as the mode of transport.
# By setting 'directMode: scooter_rental', the planner will find routes that go
# directly from origin to destination using available rental scooters.
#
# The response includes:
# - aimedStartTime/aimedEndTime: Planned departure and arrival times
# - pointsOnLink: The GPS coordinates of the route for map visualization
# - fromPlace/toPlace: Information about pickup and dropoff locations
#
# Use case: Finding the fastest e-scooter route between two points,
# useful for short urban trips where rental scooters are available.
#
{
  trip(
    from: {
      coordinates: {
        latitude: 59.91280
        longitude: 10.74603
      }
    },
    to: {
      coordinates: {
        latitude: 59.92543
        longitude: 10.78583
      }
    },
    modes: {
      directMode: scooter_rental
    }
  ) {
    tripPatterns {
      aimedStartTime
      aimedEndTime
      legs {
        mode
        distance
        aimedStartTime
        aimedEndTime
        fromPlace {
          name
          rentalVehicle {
            vehicleType {
              formFactor
              name
            }
            currentRangeMeters
          }
        }
        toPlace {
          name
        }
        pointsOnLink {
          points
        }
      }
    }
  }
}
`,
  variables: {},
};

export default query;
